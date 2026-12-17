/** @import { Component } from 'svelte' */
/** @import { HydratableContext, SSRContext } from './types.js' */
/** @import { Csp, RenderOutput, SyncRenderOutput, Sha256Source } from '../../server/public.js' */
/** @import { MaybePromise } from '#shared' */
import { async_mode_flag } from '../flags/index.js';
import { STALE_REACTION } from '../client/constants.js';
import { pop, push, set_ssr_context, ssr_context, with_ssr_context } from './context.js';
import * as e from './errors.js';
import * as w from './warnings.js';
import { BLOCK_CLOSE, BLOCK_OPEN, EMPTY_COMMENT } from './hydration.js';
import { HYDRATION_START_FAILED } from '../../constants.js';
import { attributes } from './index.js';
import { get_render_context, with_render_context, init_render_context } from './render-context.js';
import { sha256 } from './crypto.js';
import * as devalue from 'devalue';
import { has_own_property, is_array, noop } from '../shared/utils.js';
import { escape_html } from '../../escaping.js';

/** @typedef {'head' | 'body'} RendererType */
/** @typedef {{ [key in RendererType]: string }} AccumulatedContent */

/**
 * @typedef {string | Renderer} RendererItem
 */

class RenderResult {
	/** @type {() => AccumulatedContent} */
	#render;

	/** @type {() => Promise<AccumulatedContent & { hashes: { script: Sha256Source[] } }>} */
	#render_async;

	/** @type {AccumulatedContent | undefined} */
	#sync;

	/** @type {{ script: '' }} */
	#hashes = { script: '' };

	/** @type {Promise<AccumulatedContent & { hashes: { script: Sha256Source[] } }> | undefined} */
	#promise;

	/**
	 * @param {() => AccumulatedContent} render
	 * @param {() => Promise<AccumulatedContent & { hashes: { script: Sha256Source[] } }>} render_async
	 */
	constructor(render, render_async) {
		this.#render = render;
		this.#render_async = render_async;
	}

	#get() {
		return (this.#sync ??= this.#render());
	}

	get html() {
		return this.#get().body;
	}

	get head() {
		return this.#get().head;
	}

	get body() {
		return this.#get().body;
	}

	get hashes() {
		return this.#hashes;
	}

	/**
	 * This is not type-safe, but honestly it's the best I can do right now, and it's a straightforward function.
	 *
	 * @template TResult1
	 * @template [TResult2=never]
	 * @param {(value: SyncRenderOutput) => TResult1} onfulfilled
	 * @param {(reason: unknown) => TResult2} onrejected
	 */
	then(onfulfilled, onrejected) {
		if (!async_mode_flag) {
			const result = this.#get();
			const user_result = onfulfilled({
				head: result.head,
				body: result.body,
				html: result.body,
				hashes: { script: [] }
			});
			return Promise.resolve(user_result);
		}

		this.#promise ??= this.#render_async().then((result) => {
			Object.defineProperty(result, 'html', {
				// eslint-disable-next-line getter-return
				get: () => {
					e.html_deprecated();
				}
			});
			return result;
		});
		return this.#promise.then(
			(result) => onfulfilled(/** @type {SyncRenderOutput} */ (result)),
			onrejected
		);
	}
}

/**
 * Renderers are basically a tree of `string | Renderer`s, where each `Renderer` in the tree represents
 * work that may or may not have completed. A renderer can be {@link collect}ed to aggregate the
 * content from itself and all of its children, but this will throw if any of the children are
 * performing asynchronous work. To asynchronously collect a renderer, just `await` it.
 *
 * The `string` values within a renderer are always associated with the {@link type} of that renderer. To switch types,
 * call {@link child} with a different `type` argument.
 */
export class Renderer {
	/**
	 * The contents of the renderer.
	 * @type {RendererItem[]}
	 */
	#out = [];

	/**
	 * A subtree replaced by a failed snippet or serialized option body. It still
	 * needs teardown, but its promises must not block collection of the replacement.
	 * @type {Renderer | undefined}
	 */
	#discarded;

	/**
	 * Any `onDestroy` callbacks registered during execution of this renderer.
	 * @type {(() => void)[] | undefined}
	 */
	#on_destroy = undefined;

	/**
	 * Whether this renderer is a component body.
	 * @type {boolean}
	 */
	#is_component_body = false;

	/** @type {boolean} */
	#is_title = false;

	/**
	 * If set, this renderer is an error boundary. When async collection
	 * of the children fails, the failed snippet is rendered instead.
	 * @type {{
	 * 	failed: (renderer: Renderer, error: unknown, reset: () => void) => void;
	 * 	transformError: (error: unknown) => unknown;
	 * 	context: SSRContext | null;
	 * } | null}
	 */
	#boundary = null;

	/**
	 * The type of string content that this renderer is accumulating.
	 * @type {RendererType}
	 */
	type;

	/** @type {Renderer | undefined} */
	#parent;

	/**
	 * Asynchronous work associated with this renderer
	 * @type {Promise<void> | undefined}
	 */
	promise = undefined;

	/** @type {Promise<void> | undefined} */
	#block;

	// A renderer can run more than one set of thunks. Teardown needs all of them.
	#pending = 0;

	/** @type {(() => void) | undefined} */
	#on_settled;

	/**
	 * State which is associated with the content tree as a whole.
	 * It will be re-exposed, uncopied, on all children.
	 * @type {SSRState}
	 * @readonly
	 */
	global;

	/**
	 * State that is local to the branch it is declared in.
	 * It will be shallow-copied to all children.
	 *
	 * @type {{ select_value: any, multiple: boolean }}
	 */
	local;

	/**
	 * @param {SSRState} global
	 * @param {Renderer | undefined} [parent]
	 */
	constructor(global, parent) {
		this.#parent = parent;

		this.global = global;
		this.local = parent ? { ...parent.local } : { select_value: undefined, multiple: false };
		this.type = parent ? parent.type : 'body';
	}

	/**
	 * @param {(renderer: Renderer) => void} fn
	 */
	head(fn) {
		const head = new Renderer(this.global, this);
		head.type = 'head';

		this.#out.push(head);
		head.child(fn);
	}

	/**
	 * @param {Array<Promise<void>>} blockers
	 * @param {(renderer: Renderer) => void} fn
	 */
	async_block(blockers, fn) {
		this.#out.push(BLOCK_OPEN);
		this.async(blockers, fn);
		this.#out.push(BLOCK_CLOSE);
	}

	/**
	 * @param {Array<Promise<void>>} blockers
	 * @param {(renderer: Renderer) => void} fn
	 */
	async(blockers, fn) {
		if (blockers.length === 0) {
			this.child(fn);
			return;
		}

		this.child((renderer) => {
			// Capture the child's context: its callback may itself await and register
			// cleanup after the parent has been torn down.
			const context = ssr_context;
			return Promise.all(blockers).then(() => {
				if (!this.global.aborted) return with_ssr_context(context, () => fn(renderer));
			});
		});
	}

	/**
	 * Template declarations and components compiled without their own context share
	 * the enclosing renderer. Their awaits aren't part of its initialization —
	 * its onDestroy may be responsible for cancelling them.
	 * @param {Array<() => void>} thunks
	 */
	run_block(thunks) {
		const child = new Renderer(this.global, this);
		this.#out.push(child);
		const promises = this.run(thunks, child);

		// Preserve run's collection order: observe the last declaration before
		// walking the children, without overwriting the instance script's promise.
		// Earlier blocks are still visited in document order unless discarded.
		this.#block = child.promise;
		return promises;
	}

	/**
	 * @param {Array<() => void>} thunks
	 * @param {Renderer} [renderer]
	 */
	run(thunks, renderer = this) {
		const context = renderer === this ? ssr_context : renderer.#context(ssr_context);

		let promise = Promise.resolve(with_ssr_context(context, thunks[0]));
		const promises = [promise];

		if (
			context !== null &&
			(thunks.length > 1 || (ssr_context?.r === this && this.#is_component_body))
		) {
			// Later thunks and continuations within the first thunk run after initialization.
			context.i = true;
		}

		for (const fn of thunks.slice(1)) {
			promise = promise.then(() => with_ssr_context(context, fn));

			promises.push(promise);
		}

		renderer.#track(promise);

		return promises;
	}

	/**
	 * @param {(renderer: Renderer) => MaybePromise<void>} fn
	 */
	child_block(fn) {
		this.#out.push(BLOCK_OPEN);
		this.child(fn);
		this.#out.push(BLOCK_CLOSE);
	}

	/**
	 * Create a child renderer. The child renderer inherits the state from the parent,
	 * but has its own content.
	 * @param {(renderer: Renderer) => MaybePromise<void>} fn
	 */
	child(fn) {
		const child = new Renderer(this.global, this);
		this.#out.push(child);

		const result = with_ssr_context(child.#context(ssr_context), () => fn(child));

		if (result instanceof Promise) {
			child.#track(result);
			if (child.global.mode === 'sync') {
				e.await_invalid();
			}
		}

		return child;
	}

	/**
	 * Render children inside an error boundary. If the children throw and the API-level
	 * `transformError` transform handles the error (doesn't re-throw), the `failed` snippet is
	 * rendered instead. Otherwise the error propagates.
	 *
	 * @param {{ failed?: (renderer: Renderer, error: unknown, reset: () => void) => void }} props
	 * @param {(renderer: Renderer) => MaybePromise<void>} children_fn
	 */
	boundary(props, children_fn) {
		// Create a child renderer for the boundary content.
		// Mark it as a boundary so that #collect_content_async can catch
		// errors from nested async children and render the failed snippet.
		const child = new Renderer(this.global, this);
		const index = this.#out.push(child) - 1;

		const parent_context = ssr_context;

		if (props.failed) {
			child.#boundary = {
				failed: props.failed,
				transformError: this.global.transformError,
				context: parent_context
			};
		}

		try {
			const result = with_ssr_context(child.#context(parent_context), () => children_fn(child));

			if (result instanceof Promise) {
				child.#track(result);
				if (child.global.mode === 'sync') {
					e.await_invalid();
				}
			}
		} catch (error) {
			// synchronous errors are handled here, async errors will be handled in #collect_content_async
			const failed_snippet = props.failed;

			if (!failed_snippet) throw error;

			const result = with_ssr_context(parent_context, () => this.global.transformError(error));

			const fallback = (this.#out[index] = new Renderer(this.global, child));
			fallback.#discarded = child;

			/** @param {unknown} transformed */
			const render_failed = (transformed) =>
				fallback.#render_failed(parent_context, failed_snippet, transformed);

			if (result instanceof Promise) {
				if (this.global.mode === 'sync') {
					e.await_invalid();
				}

				fallback.#track(result.then(render_failed));
			} else {
				render_failed(result);
			}
		}
	}

	/** @param {SSRContext | null} parent */
	#context(parent) {
		return { ...parent, p: parent, c: null, r: this, i: parent?.i ?? false };
	}

	/**
	 * @param {SSRContext | null} parent
	 * @param {(renderer: Renderer, error: unknown, reset: () => void) => void} failed
	 * @param {unknown} error
	 */
	#render_failed(parent, failed, error) {
		// The parent may have finished by the time transformError resolves. Register
		// onDestroy callbacks on the fallback, just like in a regular child renderer.
		with_ssr_context(this.#context(parent), () => {
			this.#out.push(Renderer.#serialize_failed_boundary(error));
			failed(this, error, noop);
			this.#out.push(BLOCK_CLOSE);
		});
	}

	/**
	 * Create a component renderer. The component renderer inherits the state from the parent,
	 * but has its own content. It is treated as an ordering boundary for ondestroy callbacks.
	 * @param {(renderer: Renderer) => MaybePromise<void>} fn
	 * @param {Function} [component_fn]
	 * @returns {void}
	 */
	component(fn, component_fn) {
		push(component_fn);
		// mark before running so `onDestroy` callbacks are still collected if `fn` throws
		this.child((renderer) => {
			renderer.#is_component_body = true;
			return fn(renderer);
		});
		pop();
	}

	/**
	 * @param {Record<string, any>} attrs
	 * @param {(renderer: Renderer) => void} fn
	 * @param {string | undefined} [css_hash]
	 * @param {Record<string, boolean> | undefined} [classes]
	 * @param {Record<string, string> | undefined} [styles]
	 * @param {number | undefined} [flags]
	 * @param {boolean | undefined} [is_rich]
	 * @returns {void}
	 */
	select(attrs, fn, css_hash, classes, styles, flags, is_rich) {
		const { value, defaultValue, ...select_attrs } = attrs;
		if (select_attrs.multiple === '') select_attrs.multiple = true;

		this.push(`<select${attributes(select_attrs, css_hash, classes, styles, flags)}>`);
		this.child((renderer) => {
			renderer.local.select_value = value === undefined ? defaultValue : value;
			renderer.local.multiple = !!select_attrs.multiple;
			fn(renderer);
		});
		this.push(`${is_rich ? EMPTY_COMMENT : ''}</select>`);
	}

	/**
	 * @param {Record<string, any>} attrs
	 * @param {string | number | boolean | ((renderer: Renderer) => void)} body
	 * @param {string | undefined} [css_hash]
	 * @param {Record<string, boolean> | undefined} [classes]
	 * @param {Record<string, string> | undefined} [styles]
	 * @param {number | undefined} [flags]
	 * @param {boolean | undefined} [is_rich]
	 */
	option(attrs, body, css_hash, classes, styles, flags, is_rich) {
		this.#out.push(`<option${attributes(attrs, css_hash, classes, styles, flags)}`);

		/**
		 * @param {Renderer} renderer
		 * @param {any} value
		 * @param {{ head?: string, body: any }} content
		 */
		const close = (renderer, value, { head, body }) => {
			if (has_own_property.call(attrs, 'value')) {
				value = attrs.value;
			}

			var select_value = this.local.select_value;

			if (
				// Super edge-case, but theoretically someone could use arrays with non-multiple selects,
				// so we gotta check for the multiple attribute presence, too.
				this.local.multiple && is_array(select_value)
					? select_value.includes(value)
					: value === select_value
			) {
				renderer.#out.push(' selected=""');
			}

			renderer.#out.push(`>${body}${is_rich ? EMPTY_COMMENT : ''}</option>`);

			// super edge case, but may as well handle it
			if (head) {
				renderer.head((child) => child.push(head));
			}
		};

		if (typeof body === 'function') {
			this.child((renderer) => {
				const r = (renderer.#discarded = new Renderer(this.global, this));
				body(r);

				if (this.global.mode === 'async') {
					return r.#collect_content_async().then((content) => {
						close(renderer, content.body.replaceAll('<!---->', ''), content);
					});
				} else {
					const content = r.#collect_content();
					close(renderer, content.body.replaceAll('<!---->', ''), content);
				}
			});
		} else {
			close(this, body, { body: escape_html(body) });
		}
	}

	/**
	 * @param {(renderer: Renderer) => void} fn
	 */
	title(fn) {
		const title = new Renderer(this.global, this);
		title.type = 'head';
		title.#is_title = true;

		this.#out.push(title);
		title.child(fn);
	}

	/**
	 * @param {string | (() => Promise<string>)} content
	 */
	push(content) {
		if (typeof content === 'function') {
			this.child(async (renderer) => renderer.push(await content()));
		} else {
			this.#out.push(content);
		}
	}

	/**
	 * @param {() => void} fn
	 */
	on_destroy(fn) {
		(this.#on_destroy ??= []).push(fn);
	}

	/** @param {Promise<void>} promise */
	#track(promise) {
		this.promise = promise;
		this.#pending++;
		this.global.pending.add(promise);

		const done = () => {
			this.global.pending.delete(promise);
			if (--this.#pending === 0 && this.#on_settled) {
				this.#on_settled();
				this.#on_settled = undefined;
			}
		};

		promise.then(done, done);
	}

	/**
	 * @deprecated this is needed for legacy component bindings
	 */
	copy() {
		const copy = new Renderer(this.global, this.#parent);
		copy.type = this.type;
		copy.#is_title = this.#is_title;
		copy.#out = this.#out.map((item) => (item instanceof Renderer ? item.copy() : item));
		copy.#discarded = this.#discarded;
		copy.#block = this.#block;
		copy.promise = this.promise;
		return copy;
	}

	/**
	 * @param {Renderer} other
	 * @deprecated this is needed for legacy component bindings
	 */
	subsume(other) {
		if (this.global.mode !== other.global.mode) {
			throw new Error(
				"invariant: A renderer cannot switch modes. If you're seeing this, there's a compiler bug. File an issue!"
			);
		}

		this.local = other.local;
		this.#out = other.#out.map((item, i) => {
			const current = this.#out[i];

			if (current instanceof Renderer && item instanceof Renderer) {
				current.subsume(item);
				return current;
			}

			return item;
		});
		this.#discarded = other.#discarded;
		this.#block = other.#block;
		this.promise = other.promise;
		this.type = other.type;
		this.#is_title = other.#is_title;
	}

	get length() {
		return this.#out.length;
	}

	/**
	 * Creates the hydration comment that marks the start of a failed boundary.
	 * The error is JSON-serialized and embedded inside an HTML comment for the client
	 * to parse during hydration. The JSON is escaped to prevent `-->` or `<!--` sequences
	 * from breaking out of the comment (XSS). Uses unicode escapes which `JSON.parse()`
	 * handles transparently.
	 * @param {unknown} error
	 * @returns {string}
	 */
	static #serialize_failed_boundary(error) {
		var json = JSON.stringify(error);
		var escaped = json.replace(/>/g, '\\u003e').replace(/</g, '\\u003c');
		return `<!--${HYDRATION_START_FAILED}${escaped}-->`;
	}

	/**
	 * Only available on the server and when compiling with the `server` option.
	 * Takes a component and returns an object with `body` and `head` properties on it, which you can use to populate the HTML when server-rendering your app.
	 * @template {Record<string, any>} Props
	 * @param {Component<Props>} component
	 * @param {{ props?: Omit<Props, '$$slots' | '$$events'>; context?: Map<any, any>; idPrefix?: string; csp?: Csp }} [options]
	 * @returns {RenderOutput}
	 */
	static render(component, options = {}) {
		return /** @type {RenderOutput} */ (
			/** @type {unknown} */ (
				new RenderResult(
					() => Renderer.#render(component, options),
					() =>
						init_render_context().then(() =>
							with_render_context(() => Renderer.#render_async(component, options))
						)
				)
			)
		);
	}

	/**
	 * runs onDestroy callbacks deepest component first, each with its child renderers in document order
	 * only call once the content has been collected
	 * @param {boolean} suppress_errors so callback errors on a failed render do not mask the render error
	 */
	#run_on_destroy(suppress_errors) {
		let first_error;
		let has_error = false;

		/** @param {Iterable<() => void>} callbacks */
		const destroy = (callbacks) => {
			for (const cleanup of callbacks) {
				try {
					cleanup();
				} catch (error) {
					if (!suppress_errors && !has_error) {
						first_error = error;
						has_error = true;
					}
				}
			}
		};

		/**
		 * @param {Renderer} renderer
		 * @param {Renderer[]} group renderers belonging to the enclosing component
		 * @param {number} [start] resume at the first child created after teardown began
		 */
		const visit = (renderer, group, start) => {
			// A discarded <option> can still be collecting its body. Don't start a new
			// failed snippet in place of a branch we've already torn down.
			renderer.#boundary = null;

			if (start === undefined) {
				// Pending work must not hold up its ancestors. A parent's cleanup may
				// itself be what cancels the outstanding task.
				if (renderer.#is_component_body || renderer.#pending) group = [];
				if (renderer.#on_destroy || renderer.#pending) group.push(renderer);
			}

			for (let i = start ?? 0; i < renderer.#out.length; i++) {
				const child = renderer.#out[i];
				if (!(child instanceof Renderer)) continue;
				if (child.#discarded) visit(child.#discarded, group);
				visit(child, group);
			}

			if (renderer.#pending) {
				// Initialization can register more callbacks and create new children after an await.
				const index = renderer.#out.length;
				renderer.#on_settled = () => visit(renderer, group, index);
			} else if (renderer.#is_component_body || start !== undefined) {
				for (const item of group) {
					if (item.#on_destroy) destroy(item.#on_destroy);
				}
			}
		};

		const store_cleanup = this.global.store_cleanup;
		this.global.store_cleanup = null;

		visit(this, []);
		if (store_cleanup) destroy(store_cleanup);
		// Errors from discarded work can no longer be reported to the caller.
		suppress_errors = true;

		if (has_error) throw first_error;
	}

	/**
	 * @param {'sync' | 'async'} mode
	 * @param {{ idPrefix?: string; csp?: Csp; transformError?: (error: unknown) => unknown }} options
	 * @returns {Renderer}
	 */
	static #create(mode, options) {
		if (options.idPrefix?.includes('--')) {
			e.invalid_id_prefix();
		}

		return new Renderer(
			new SSRState(
				mode,
				options.idPrefix ? options.idPrefix + '-' : '',
				options.csp,
				options.transformError
			)
		);
	}

	/**
	 * Render a component. Throws if any of the children are performing asynchronous work.
	 *
	 * @template {Record<string, any>} Props
	 * @param {Component<Props>} component
	 * @param {{ props?: Omit<Props, '$$slots' | '$$events'>; context?: Map<any, any>; idPrefix?: string }} options
	 * @returns {AccumulatedContent}
	 */
	static #render(component, options) {
		var previous_context = ssr_context;
		const renderer = Renderer.#create('sync', options);
		/** @type {AccumulatedContent | undefined} */
		let result;
		let render_error;
		let failed = false;

		try {
			try {
				Renderer.#open_render(renderer, component, options);
				result = Renderer.#close_render(renderer.#collect_content(), renderer);
			} catch (error) {
				render_error = error;
				failed = true;
			}

			renderer.#run_on_destroy(failed);
			if (failed) throw render_error;

			return /** @type {AccumulatedContent} */ (result);
		} finally {
			renderer.global.abort();
			set_ssr_context(previous_context);
		}
	}

	/**
	 * Render a component.
	 *
	 * @template {Record<string, any>} Props
	 * @param {Component<Props>} component
	 * @param {{ props?: Omit<Props, '$$slots' | '$$events'>; context?: Map<any, any>; idPrefix?: string; csp?: Csp }} options
	 * @returns {Promise<AccumulatedContent & { hashes: { script: Sha256Source[] } }>}
	 */
	static async #render_async(component, options) {
		const previous_context = ssr_context;
		const renderer = Renderer.#create('async', options);
		/** @type {(AccumulatedContent & { hashes: { script: Sha256Source[] } }) | undefined} */
		let result;
		let render_error;
		let failed = false;

		try {
			try {
				Renderer.#open_render(renderer, component, options);
				const content = await renderer.#collect_content_async();
				const hydratables = await renderer.#collect_hydratables();
				if (hydratables !== null) {
					content.head = hydratables + content.head;
				}
				result = Renderer.#close_render(content, renderer);
			} catch (error) {
				render_error = error;
				failed = true;
				renderer.global.abort();
				await renderer.global.settle();
			}

			renderer.#run_on_destroy(failed);
			if (failed) throw render_error;

			return /** @type {AccumulatedContent & { hashes: { script: Sha256Source[] } }} */ (result);
		} finally {
			set_ssr_context(previous_context);
			renderer.global.abort();
		}
	}

	/**
	 * Collect all of the code from the `out` array and return it as a string, or a promise resolving to a string.
	 * @param {AccumulatedContent} content
	 * @returns {AccumulatedContent}
	 */
	#collect_content(content = { head: '', body: '' }) {
		for (const item of this.#out) {
			if (typeof item === 'string') {
				content[this.type] += item;
			} else if (item.#is_title) {
				this.global.title = item.#collect_content().head;
			} else {
				item.#collect_content(content);
			}
		}

		return content;
	}

	/**
	 * Collect all of the code from the `out` array and return it as a string.
	 * @param {AccumulatedContent} content
	 * @returns {Promise<AccumulatedContent>}
	 */
	async #collect_content_async(content = { head: '', body: '' }) {
		if (this.#block) await Promise.all([this.promise, this.#block]);
		else await this.promise;

		// no danger to sequentially awaiting stuff in here; all of the work is already kicked off
		for (let i = 0; i < this.#out.length; i++) {
			const item = this.#out[i];
			if (typeof item === 'string') {
				content[this.type] += item;
			} else if (item.#is_title) {
				this.global.title = (await item.#collect_content_async()).head;
			} else {
				if (item.#boundary) {
					// This renderer is an error boundary - collect into a separate
					// accumulator so we can discard partial content on error
					/** @type {AccumulatedContent} */
					const boundary_content = { head: '', body: '' };
					const title = this.global.title;

					try {
						await item.#collect_content_async(boundary_content);
						// Success - merge into the main content
						content.head += boundary_content.head;
						content.body += boundary_content.body;
					} catch (error) {
						// a failed boundary does not render its title
						this.global.title = title;

						if (!item.#boundary) throw error;
						const { context, failed, transformError } = item.#boundary;

						const promise = with_ssr_context(context, () => transformError(error));
						const transformed = await promise;
						if (!item.#boundary) throw error;

						// Render the failed snippet instead of the partial children content
						const fallback = (this.#out[i] = new Renderer(item.global, item));
						fallback.#discarded = item;
						fallback.#render_failed(context, failed, transformed);
						await fallback.#collect_content_async(content);
					}
				} else {
					await item.#collect_content_async(content);
				}
			}
		}

		return content;
	}

	async #collect_hydratables() {
		const ctx = get_render_context().hydratable;

		for (const [_, key] of ctx.unresolved_promises) {
			// this is a problem -- it means we've finished the render but we're still waiting on a promise to resolve so we can
			// serialize it, so we're blocking the response on useless content.
			w.unresolved_hydratable(key, ctx.lookup.get(key)?.stack ?? '<missing stack trace>');
		}

		for (const comparison of ctx.comparisons) {
			// these reject if there's a mismatch
			await comparison;
		}

		return await this.#hydratable_block(ctx);
	}

	/**
	 * @template {Record<string, any>} Props
	 * @param {Renderer} renderer
	 * @param {import('svelte').Component<Props>} component
	 * @param {{ props?: Omit<Props, '$$slots' | '$$events'>; context?: Map<any, any>; idPrefix?: string; csp?: Csp; transformError?: (error: unknown) => unknown }} options
	 * @returns {void}
	 */
	static #open_render(renderer, component, options) {
		var previous_context = ssr_context;

		try {
			/** @type {SSRContext} */
			const context = { p: null, c: options.context ?? null, r: renderer, i: false };
			set_ssr_context(context);

			renderer.push(BLOCK_OPEN);
			// @ts-expect-error
			component(renderer, options.props ?? {});
			renderer.push(BLOCK_CLOSE);
		} finally {
			set_ssr_context(previous_context);
		}
	}

	/**
	 * @param {AccumulatedContent} content
	 * @param {Renderer} renderer
	 * @returns {AccumulatedContent & { hashes: { script: Sha256Source[] } }}
	 */
	static #close_render(content, renderer) {
		let head = content.head + renderer.global.title;
		let body = content.body;

		for (const { hash, code } of renderer.global.css) {
			head += `<style id="${hash}">${code}</style>`;
		}

		return {
			head,
			body,
			hashes: {
				script: renderer.global.csp.script_hashes
			}
		};
	}

	/**
	 * @param {HydratableContext} ctx
	 */
	async #hydratable_block(ctx) {
		if (ctx.lookup.size === 0) {
			return null;
		}

		let entries = [];
		let has_promises = false;

		for (const [k, v] of ctx.lookup) {
			if (v.promises) {
				has_promises = true;
				for (const p of v.promises) await p;
			}

			entries.push(`[${devalue.uneval(k)},${v.serialized}]`);
		}

		let prelude = `const h = (window.__svelte ??= {}).h ??= new Map();`;

		if (has_promises) {
			prelude = `const r = (v) => Promise.resolve(v);
				${prelude}`;
		}

		const body = `
			{
				${prelude}

				for (const [k, v] of [
					${entries.join(',\n\t\t\t\t\t')}
				]) {
					h.set(k, v);
				}
			}
		`;

		let csp_attr = '';
		if (this.global.csp.nonce) {
			csp_attr = ` nonce="${this.global.csp.nonce}"`;
		} else if (this.global.csp.hash) {
			// note to future selves: this doesn't need to be optimized with a Map<body, hash>
			// because the it's impossible for identical data to occur multiple times in a single render
			// (this would require the same hydratable key:value pair to be serialized multiple times)
			const hash = await sha256(body);
			this.global.csp.script_hashes.push(`sha256-${hash}`);
		}

		return `\n\t\t<script${csp_attr}>${body}</script>`;
	}
}

export class SSRState {
	/** @readonly @type {Csp & { script_hashes: Sha256Source[] }} */
	csp;

	/** @readonly @type {'sync' | 'async'} */
	mode;

	/** @readonly @type {() => string} */
	uid;

	/** @readonly @type {Set<{ hash: string; code: string }>} */
	css = new Set();

	/** set while collecting so the last title in document order wins */
	title = '';

	/** @type {Set<Promise<unknown>>} */
	pending = new Set();

	/** @type {AbortController | null} */
	#controller = null;

	/**
	 * Subscriptions not yet stopped by unsubscribe_stores. Null once teardown starts.
	 * @type {Set<() => void> | null | undefined}
	 */
	store_cleanup;

	aborted = false;

	/**
	 * `transformError` passed to `render`. Called when an error boundary catches an error.
	 * Throws by default if unset in `render`.
	 * @type {(error: unknown) => unknown}
	 */
	transformError;

	/**
	 * @param {'sync' | 'async'} mode
	 * @param {string} id_prefix
	 * @param {Csp} csp
	 * @param {((error: unknown) => unknown) | undefined} [transformError]
	 */
	constructor(mode, id_prefix = '', csp = { hash: false }, transformError) {
		this.mode = mode;
		this.csp = { ...csp, script_hashes: [] };

		this.transformError =
			transformError ??
			((error) => {
				throw error;
			});

		let uid = 1;
		this.uid = () => `${id_prefix}s${uid++}`;
	}

	async settle() {
		while (this.pending.size > 0) {
			await Promise.allSettled([...this.pending]);
		}
	}

	abort() {
		if (this.aborted) return;
		this.aborted = true;
		this.#controller?.abort(STALE_REACTION);
	}

	get_abort_signal() {
		const controller = (this.#controller ??= new AbortController());
		if (this.aborted) controller.abort(STALE_REACTION);
		return controller.signal;
	}
}
