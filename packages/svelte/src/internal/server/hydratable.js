/** @import { HydratableLookupEntry } from '#server' */
/** @import { UnevalReplacer } from 'devalue' */
import { async_mode_flag } from '../flags/index.js';
import { get_render_context } from './render-context.js';
import * as e from './errors.js';
import * as devalue from 'devalue';
import { DEV } from 'esm-env';
import { get_user_code_location } from './dev.js';

/**
 * @template T
 * @param {string} key
 * @param {() => T} fn
 * @returns {T}
 */
export function hydratable(key, fn) {
	if (!async_mode_flag) {
		e.experimental_async_required({ name: 'hydratable' });
	}

	const { hydratable } = get_render_context();

	let entry = hydratable.lookup.get(key);

	if (entry !== undefined) {
		if (DEV) {
			const comparison = compare(key, entry, encode(key, fn()));
			comparison.catch(() => {});
			hydratable.comparisons.push(comparison);
		}

		return /** @type {T} */ (entry.value);
	}

	const value = fn();

	entry = encode(key, value, hydratable.unresolved_promises);
	hydratable.lookup.set(key, entry);

	return value;
}

/**
 * @param {string} key
 * @param {any} value
 * @param {Map<Promise<any>, string>} [unresolved]
 */
function encode(key, value, unresolved) {
	/** @type {HydratableLookupEntry} */
	const entry = { value, serialized: '' };

	if (DEV) {
		entry.stack = get_user_code_location();
	}

	let uid = 1;

	/** @type {UnevalReplacer} */
	const replacer = (value, js) => {
		if (is_promise(value)) {
			// we serialize promises as `<${i}>`, because it's impossible for that string
			// to occur 'naturally' — devalue escapes `<` as `\u003C` in every string, key,
			// regex source and URL it outputs, and never emits it in generated code.
			// (a quoted placeholder like `"1"` is not safe, since it's how the string '1' is serialized.)
			// this placeholder is returned synchronously from `uneval`, which includes it in the
			// serialized string. Later (at least one microtask from now), when `p.then` runs, it'll
			// be replaced.
			const id = uid++;
			const placeholder = `<${id}>`;
			const p = value
				.then((v) => {
					entry.serialized = entry.serialized.replace(
						placeholder,
						// use the function form here to prevent any string replacement characters from being interpreted
						// in `v`, as it's potentially user-controlled and therefore potentially malicious.
						// https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/String/replace#specifying_a_string_as_the_replacement
						() => `r(${devalue.uneval(v, replacer)})`
					);
				})
				.catch((devalue_error) =>
					e.hydratable_serialization_failed({
						key,
						stack: serialization_stack(entry.stack, devalue_error?.stack)
					})
				);

			unresolved?.set(p, key);
			// prevent unhandled rejections from crashing the server, track which promises are still resolving when render is complete
			p.catch(() => {}).finally(() => unresolved?.delete(p));

			(entry.promises ??= []).push(p);

			// the replacer must return a `js` fragment — interpolated values are serialized,
			// so `<${id}>` renders as e.g. `<1>`, matching `placeholder`
			const fragment = js`<${id}>`;

			// A user may still be using SvelteKit 2/3 which may resolve to devalue v5
			// rather than v6 on the server because of npm's node_modules structure
			return typeof fragment === 'string' ? /** @type {any} */ (placeholder) : fragment;
		}
	};

	entry.serialized = devalue.uneval(entry.value, replacer);

	return entry;
}

/**
 * @param {any} value
 * @returns {value is Promise<any>}
 */
function is_promise(value) {
	// we use this check rather than `instanceof Promise`
	// because it works cross-realm
	return Object.prototype.toString.call(value) === '[object Promise]';
}

/**
 * @param {string} key
 * @param {HydratableLookupEntry} a
 * @param {HydratableLookupEntry} b
 */
async function compare(key, a, b) {
	// note: these need to be loops (as opposed to Promise.all) because
	// additional promises can get pushed to them while we're awaiting
	// an earlier one
	for (const p of a?.promises ?? []) {
		await p;
	}

	for (const p of b?.promises ?? []) {
		await p;
	}

	if (a.serialized !== b.serialized) {
		const a_stack = /** @type {string} */ (a.stack);
		const b_stack = /** @type {string} */ (b.stack);

		const stack =
			a_stack === b_stack
				? `Occurred at:\n${a_stack}`
				: `First occurrence at:\n${a_stack}\n\nSecond occurrence at:\n${b_stack}`;

		e.hydratable_clobbering({ key, stack });
	}
}

/**
 * @param {string | undefined} root_stack
 * @param {string | undefined} uneval_stack
 */
function serialization_stack(root_stack, uneval_stack) {
	let out = '';
	if (root_stack) {
		out += root_stack + '\n';
	}
	if (uneval_stack) {
		out += 'Caused by:\n' + uneval_stack + '\n';
	}
	return out || '<missing stack trace>';
}
