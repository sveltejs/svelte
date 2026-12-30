/** @import { AnimateFn, Animation, AnimationConfig, EachItem, Effect, EffectNodes, TransitionFn, TransitionManager } from '#client' */
import { noop, is_function } from '../../../shared/utils.js';
import { effect } from '../../reactivity/effects.js';
import { active_effect, untrack } from '../../runtime.js';
import { loop } from '../../loop.js';
import { should_intro } from '../../render.js';
import { TRANSITION_GLOBAL, TRANSITION_IN, TRANSITION_OUT } from '../../../../constants.js';
import { BLOCK_EFFECT, DESTROYED, REACTION_RAN, EFFECT_TRANSPARENT } from '#client/constants';
import { queue_micro_task } from '../task.js';
import { without_reactive_context } from './bindings/shared.js';
import { invoke_error_boundary } from '../../error-handling.js';

/**
 * Callbacks of outros cut short inside `hold_outros`
 * @type {Array<() => void> | null}
 */
var held_outros = null;

/**
 * Runs `fn` and returns the callbacks of the outros it cuts short, instead of calling them
 * once it's over, so that the caller decides when those outros count as finished
 * @param {() => void} fn
 * @returns {Array<() => void>}
 */
export function hold_outros(fn) {
	var previous = held_outros;
	var held = (held_outros = /** @type {Array<() => void>} */ ([]));

	try {
		fn();
	} finally {
		held_outros = previous;
	}

	return held;
}

/**
 * @param {Element} element
 * @param {'introstart' | 'introend' | 'outrostart' | 'outroend'} type
 * @returns {void}
 */
function dispatch_event(element, type) {
	without_reactive_context(() => {
		element.dispatchEvent(new CustomEvent(type));
	});
}

/**
 * Converts a property to the camel-case format expected by Element.animate(), KeyframeEffect(), and KeyframeEffect.setKeyframes().
 * @param {string} style
 * @returns {string}
 */
function css_property_to_camelcase(style) {
	// in compliance with spec
	if (style === 'float') return 'cssFloat';
	if (style === 'offset') return 'cssOffset';

	// do not rename custom @properties
	if (style.startsWith('--')) return style;

	const parts = style.split('-');
	if (parts.length === 1) return parts[0];
	return (
		parts[0] +
		parts
			.slice(1)
			.map(/** @param {any} word */ (word) => word[0].toUpperCase() + word.slice(1))
			.join('')
	);
}

/**
 * @param {string} css
 * @returns {Keyframe}
 */
function css_to_keyframe(css) {
	/** @type {Keyframe} */
	const keyframe = {};
	const parts = css.split(';');
	for (const part of parts) {
		const [property, value] = part.split(':');
		if (!property || value === undefined) break;

		const formatted_property = css_property_to_camelcase(property.trim());
		keyframe[formatted_property] = value.trim();
	}
	return keyframe;
}

/** @param {number} t */
const linear = (t) => t;

/** @type {Effect | null} */
let animation_effect_override = null;

/** @param {Effect | null} v */
export function set_animation_effect_override(v) {
	animation_effect_override = v;
}

/**
 * Called inside keyed `{#each ...}` blocks (as `$.animation(...)`). This creates an animation manager
 * and attaches it to the block, so that moves can be animated following reconciliation.
 * @template P
 * @param {Element} element
 * @param {() => AnimateFn<P | undefined>} get_fn
 * @param {(() => P) | null} get_params
 */
export function animation(element, get_fn, get_params) {
	var effect = animation_effect_override ?? /** @type {Effect} */ (active_effect);
	var nodes = /** @type {EffectNodes} */ (effect.nodes);

	/** @type {DOMRect} */
	var from;

	/** @type {DOMRect} */
	var to;

	/** @type {Animation | undefined} */
	var animation;

	/** @type {null | { position: string, width: string, height: string, transform: string }} */
	var original_styles = null;
	/** Captured pre-absolute size, set by `capture_size`, consumed by `set_position`. */
	var frozen_width = '';
	/** Captured pre-absolute size, set by `capture_size`, consumed by `set_position`. */
	var frozen_height = '';

	nodes.a ??= {
		element,
		measure() {
			from = this.element.getBoundingClientRect();
		},
		apply() {
			animation?.abort();

			to = this.element.getBoundingClientRect();

			if (
				from.left !== to.left ||
				from.right !== to.right ||
				from.top !== to.top ||
				from.bottom !== to.bottom
			) {
				const options = get_fn()(this.element, { from, to }, get_params?.());

				animation = animate(
					this.element,
					options,
					undefined,
					1,
					() => {},
					() => {
						animation?.abort();
						animation = undefined;
					}
				);
			}
		},
		capture_size() {
			original_styles = null;

			// If an animation is already running, transforming the element is likely to fail,
			// because the styles applied by the animation take precedence. In the case of crossfade,
			// that means the `translate(...)` of the crossfade transition overrules the `translate(...)`
			// we would apply below, leading to the element jumping somewhere to the top left.
			if (this.element.getAnimations().length) return;

			// It's important to destructure these to get fixed values - the object itself has getters,
			// and changing the style to 'absolute' can for example influence the width. We also have
			// to capture this BEFORE any sibling has been mutated, so that the recorded dimensions
			// reflect the original layout (matters in flex/grid containers).
			var { position, width, height } = getComputedStyle(this.element);

			if (position === 'absolute' || position === 'fixed') return;

			var style = /** @type {HTMLElement | SVGElement} */ (this.element).style;

			original_styles = {
				position: style.position,
				width: style.width,
				height: style.height,
				transform: style.transform
			};
			frozen_width = width;
			frozen_height = height;
		},
		set_position() {
			if (original_styles === null) return;

			var style = /** @type {HTMLElement | SVGElement} */ (this.element).style;

			style.position = 'absolute';
			style.width = frozen_width;
			style.height = frozen_height;
		},
		set_transform() {
			if (original_styles === null) return;

			var to = this.element.getBoundingClientRect();

			if (from.left !== to.left || from.top !== to.top) {
				var style = /** @type {HTMLElement | SVGElement} */ (this.element).style;
				var translate = `translate(${from.left - to.left}px, ${from.top - to.top}px)`;
				style.transform = style.transform ? `${style.transform} ${translate}` : translate;
			}
		},
		unfix() {
			if (original_styles) {
				var style = /** @type {HTMLElement | SVGElement} */ (this.element).style;

				style.position = original_styles.position;
				style.width = original_styles.width;
				style.height = original_styles.height;
				style.transform = original_styles.transform;
			}
		},
		stop() {
			animation?.abort();
			animation = undefined;
		}
	};

	// in the case of a `<svelte:element>`, it's possible for `$.animation(...)` to be called
	// when an animation manager already exists, if the tag changes. in that case, we need to
	// swap out the element rather than creating a new manager, in case it happened at the same
	// moment as a reconciliation
	nodes.a.element = element;
}

/**
 * Called inside block effects as `$.transition(...)`. This creates a transition manager and
 * attaches it to the current effect — later, inside `pause_effect` and `resume_effect`, we
 * use this to create `intro` and `outro` transitions.
 * @template P
 * @param {number} flags
 * @param {HTMLElement} element
 * @param {() => TransitionFn<P | undefined>} get_fn
 * @param {(() => P) | null} get_params
 * @returns {void}
 */
export function transition(flags, element, get_fn, get_params) {
	var is_intro = (flags & TRANSITION_IN) !== 0;
	var is_outro = (flags & TRANSITION_OUT) !== 0;
	var is_both = is_intro && is_outro;
	var is_global = (flags & TRANSITION_GLOBAL) !== 0;
	var intro_pending = is_intro && should_intro;

	/** @type {'in' | 'out' | 'both'} */
	var direction = is_both ? 'both' : is_intro ? 'in' : 'out';

	/** @type {AnimationConfig | ((opts: { direction: 'in' | 'out' }) => AnimationConfig) | undefined} */
	var current_options;

	var inert = element.inert;

	/**
	 * The default overflow style, stashed so we can revert changes during the transition
	 * that are necessary to work around a Safari <18 bug
	 * TODO 6.0 remove this, if older versions of Safari have died out enough
	 */
	var overflow = element.style.overflow;

	/** @type {Animation | undefined} */
	var intro;

	/** @type {Animation | undefined} */
	var outro;

	/**
	 * The callback of the outro that is running, which tells the effect being paused that it finished
	 * @type {(() => void) | undefined}
	 */
	var outro_callback;

	function get_options() {
		return without_reactive_context(() => {
			// If a transition is still ongoing, we use the existing options rather than generating
			// new ones. This ensures that reversible transitions reverse smoothly, rather than
			// jumping to a new spot because (for example) a different `duration` was used
			return (current_options ??= get_fn()(element, get_params?.() ?? /** @type {P} */ ({}), {
				direction
			}));
		});
	}

	/** @type {TransitionManager} */
	var transition = {
		is_global,
		in() {
			intro_pending = false;
			element.inert = inert;
			outro_callback = undefined;

			if (!is_intro) {
				outro?.abort();
				outro?.reset?.();
				return;
			}

			if (!is_outro) {
				// if we intro then outro then intro again, we want to abort the first intro,
				// if it's not a bidirectional transition
				intro?.abort();
			}

			intro = animate(
				element,
				get_options(),
				outro,
				1,
				() => {
					dispatch_event(element, 'introstart');
				},
				() => {
					dispatch_event(element, 'introend');

					// Ensure we cancel the animation to prevent leaking
					intro?.abort();
					intro = current_options = undefined;

					element.style.overflow = overflow;
				}
			);
		},
		out(fn) {
			if (!is_outro) {
				fn?.();
				current_options = undefined;
				return;
			}

			// the boundary that owns this element failed before its outro could start
			if ((e.f & DESTROYED) !== 0) {
				fn?.();
				return;
			}

			element.inert = true;

			try {
				var options = get_options();
			} catch (error) {
				// outros start outside the effect that owns them, so report the error to its boundary
				// ourselves. If one handles it, let the element go as if it had no outro, but only once
				// the boundary has handled it, which takes a while if `transformError` is async: letting
				// it go can destroy the boundary, if the boundary is inside the branch that is leaving,
				// and the error would be lost. So a `transformError` that never settles keeps it around
				invoke_error_boundary(error, e, fn);
				return;
			}

			outro_callback = fn;

			outro = animate(
				element,
				options,
				intro,
				0,
				() => {
					dispatch_event(element, 'outrostart');
				},
				() => {
					outro_callback = undefined;
					dispatch_event(element, 'outroend');
					fn?.();
				}
			);
		},
		stop: () => {
			intro?.abort();
			outro?.abort();

			// An outro cut short because its element is destroyed still counts as finished, so that
			// an effect being paused around it can go. That only matters when something inside the
			// paused effect is destroyed, such as a boundary that fails while its branch leaves.
			// Wait until the destruction is over, so that it isn't interrupted by another one
			if (outro_callback !== undefined) {
				if (held_outros !== null) held_outros.push(outro_callback);
				else queue_micro_task(outro_callback);
				outro_callback = undefined;
			}
		}
	};

	var e = /** @type {Effect & { nodes: EffectNodes }} */ (active_effect);

	(e.nodes.t ??= []).push(transition);

	// if this is a local transition, we only want to run it if the parent (branch) effect's
	// parent (block) effect is where the state change happened. we can determine that by
	// looking at whether the block effect is currently initializing
	if (intro_pending && !is_global) {
		var block = /** @type {Effect | null} */ (e.parent);

		// skip over transparent blocks (e.g. snippets, else-if blocks)
		while (block && (block.f & EFFECT_TRANSPARENT) !== 0) {
			while ((block = block.parent)) {
				if ((block.f & BLOCK_EFFECT) !== 0) break;
			}
		}

		intro_pending = !block || (block.f & REACTION_RAN) !== 0;
	}

	if (intro_pending) {
		effect(() => {
			// Resuming an offscreen branch may have already started the intro.
			if (intro_pending) untrack(() => transition.in());
		});
	}
}

/**
 * Animates an element, according to the provided configuration
 * @param {Element} element
 * @param {AnimationConfig | ((opts: { direction: 'in' | 'out' }) => AnimationConfig)} options
 * @param {Animation | undefined} counterpart The corresponding intro/outro to this outro/intro
 * @param {number} t2 The target `t` value — `1` for intro, `0` for outro
 * @param {(() => void)} on_begin Called just before beginning the animation
 * @param {(() => void)} on_finish Called after successfully completing the animation
 * @returns {Animation}
 */
function animate(element, options, counterpart, t2, on_begin, on_finish) {
	var is_intro = t2 === 1;
	var aborted = false;

	if (is_function(options)) {
		// In the case of a deferred transition (such as `crossfade`), `option` will be
		// a function rather than an `AnimationConfig`. We need to call this function
		// once the DOM has been updated...
		/** @type {Animation} */
		var a;

		queue_micro_task(() => {
			if (aborted) return;
			var o = options({ direction: is_intro ? 'in' : 'out' });
			a = animate(element, o, counterpart, t2, on_begin, on_finish);
		});

		// ...but we want to do so without using `async`/`await` everywhere, so
		// we return a facade that allows everything to remain synchronous
		return {
			abort: () => {
				aborted = true;
				a?.abort();
			},
			deactivate: () => a?.deactivate(),
			reset: () => a?.reset(),
			t: () => a?.t() ?? 1 - t2
		};
	}

	counterpart?.deactivate();

	const { delay = 0, duration = 0, css, tick, easing = linear } = options ?? {};

	/** @type {globalThis.Animation} */
	var animation;

	var get_t = () => 1 - t2;

	function finish() {
		get_t = () => t2;
		tick?.(t2, 1 - t2);
		on_finish();
	}

	function start() {
		on_begin();

		// for bidirectional transitions, we start from the current position,
		// rather than doing a full intro/outro
		var t1 = counterpart?.t() ?? 1 - t2;
		counterpart?.abort();

		var delta = t2 - t1;
		var d = duration * Math.abs(delta);

		// Treat NaN (e.g. from a zero-size FLIP rect) like a zero-duration animation.
		if (!d) {
			if (css && !is_intro) {
				var keyframe = css_to_keyframe(css(t2, 1 - t2));
				animation = element.animate([keyframe, keyframe], { duration: 0, fill: 'forwards' });
			}

			finish();
			return;
		}

		var keyframes = [];

		/**
		 * Whether or not the CSS includes `overflow: hidden`, in which case we need to
		 * add it as an inline style to work around a Safari <18 bug
		 * TODO 6.0 remove this, if possible
		 */
		var needs_overflow_hidden = false;

		if (css) {
			var n = Math.ceil(d / (1000 / 60)); // `n` must be an integer, or we risk missing the `t2` value

			for (var i = 0; i <= n; i += 1) {
				var t = t1 + delta * easing(i / n);
				var styles = css_to_keyframe(css(t, 1 - t));
				keyframes.push(styles);

				needs_overflow_hidden ||= styles.overflow === 'hidden';
			}
		}

		if (needs_overflow_hidden) {
			/** @type {HTMLElement} */ (element).style.overflow = 'hidden';
		}

		get_t = () => {
			var time = /** @type {number} */ (
				/** @type {globalThis.Animation} */ (animation).currentTime
			);

			return t1 + delta * easing(time / d);
		};

		if (tick) {
			loop(() => {
				if (animation.playState !== 'running') return false;

				var t = get_t();
				tick(t, 1 - t);

				return true;
			});
		}

		animation = element.animate(keyframes, { duration: d, fill: 'forwards' });
		animation.onfinish = finish;
	}

	if (!duration && !delay) {
		start();
	} else {
		// wait a microtask before applying the initial styles and creating the dummy animation,
		// so that transitions created in the same batch (e.g. on nested elements) all measure
		// the DOM first (#18421). this still happens before the next paint, so the element
		// won't be rendered without styles applied (#14732)
		queue_micro_task(() => {
			if (aborted) return;

			var keyframes = [];

			if (is_intro && counterpart === undefined) {
				if (tick) {
					tick(0, 1); // TODO put in nested effect, to avoid interleaved reads/writes?
				}

				if (css) {
					var styles = css_to_keyframe(css(0, 1));
					keyframes.push(styles, styles);
				}
			}

			// create a dummy animation that lasts as long as the delay (but with whatever devtools
			// multiplier is in effect). in the common case that it is `0`, we keep it anyway so that
			// the CSS keyframes aren't created until the DOM is updated
			//
			// fill forwards to prevent the element from rendering without styles applied
			// see https://github.com/sveltejs/svelte/issues/14732
			animation = element.animate(keyframes, { duration: delay, fill: 'forwards' });

			animation.onfinish = () => {
				// remove dummy animation from the stack to prevent conflict with main animation
				animation.cancel();
				start();
			};
		});
	}

	return {
		abort: () => {
			aborted = true;

			if (animation) {
				animation.cancel();
				// This prevents memory leaks in Chromium
				animation.effect = null;
				// This prevents onfinish to be launched after cancel(),
				// which can happen in some rare cases
				// see https://github.com/sveltejs/svelte/issues/13681
				animation.onfinish = noop;
			}
		},
		deactivate: () => {
			on_finish = noop;
		},
		reset: () => {
			if (t2 === 0) {
				tick?.(1, 0);
			}
		},
		t: () => get_t()
	};
}
