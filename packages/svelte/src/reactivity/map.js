/** @import { Source } from '#client' */
import { DEV } from 'esm-env';
import {
	source,
	state,
	check_mutation,
	unchecked_set,
	unchecked_increment,
	defer_eager_effects,
	flush_deferred_eager_effects
} from '../internal/client/reactivity/sources.js';
import { eager_effects_used } from '../internal/client/reactivity/effects.js';
import { label, tag } from '../internal/client/dev/tracing.js';
import { get, update_version } from '../internal/client/runtime.js';
import { mutate_map, read_map } from '../internal/client/reactivity/collections.js';

/**
 * A reactive version of the built-in [`Map`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Map) object.
 * Reading contents of the map (by iterating, or by reading `map.size` or calling `map.get(...)` or `map.has(...)` as in the [tic-tac-toe example](https://svelte.dev/playground/0b0ff4aa49c9443f9b47fe5203c78293) below) in an [effect](https://svelte.dev/docs/svelte/$effect) or [derived](https://svelte.dev/docs/svelte/$derived)
 * will cause it to be re-evaluated as necessary when the map is updated.
 *
 * Note that values in a reactive map are _not_ made [deeply reactive](https://svelte.dev/docs/svelte/$state#Deep-state).
 *
 * ```svelte
 * <script>
 * 	import { SvelteMap } from 'svelte/reactivity';
 * 	import { result } from './game.js';
 *
 * 	let board = new SvelteMap();
 * 	let player = $state('x');
 * 	let winner = $derived(result(board));
 *
 * 	function reset() {
 * 		player = 'x';
 * 		board.clear();
 * 	}
 * </script>
 *
 * <div class="board">
 * 	{#each Array(9), i}
 * 		<button
 * 			disabled={board.has(i) || winner}
 * 			onclick={() => {
 * 				board.set(i, player);
 * 				player = player === 'x' ? 'o' : 'x';
 * 			}}
 * 		>{board.get(i)}</button>
 * 	{/each}
 * </div>
 *
 * {#if winner}
 * 	<p>{winner} wins!</p>
 * 	<button onclick={reset}>reset</button>
 * {:else}
 * 	<p>{player} is next</p>
 * {/if}
 * ```
 *
 * @template K
 * @template V
 * @extends {Map<K, V>}
 */
export class SvelteMap extends Map {
	/** @type {Map<K, Source<number>>} */
	#sources = new Map();
	#version = state(0);
	#size = state(0);
	#update_version = update_version || -1;

	/**
	 * @param {Iterable<readonly [K, V]> | null | undefined} [value]
	 */
	constructor(value) {
		super();

		if (DEV) {
			// If the value is invalid then the native exception will fire here
			value = new Map(value);

			tag(this.#version, 'SvelteMap version');
			tag(this.#size, 'SvelteMap.size');
		}

		if (value) {
			for (var [key, v] of value) {
				super.set(key, v);
			}
			this.#size.v = super.size;
		}
	}

	/**
	 * If the source is being created inside the same reaction as the SvelteMap instance,
	 * we use `state` so that it will not be a dependency of the reaction. Otherwise we
	 * use `source` so it will be.
	 *
	 * @template T
	 * @param {T} value
	 * @returns {Source<T>}
	 */
	#source(value) {
		return update_version === this.#update_version ? state(value) : source(value);
	}

	/** @param {K} key */
	has(key) {
		var view = read_map(this);
		var sources = this.#sources;
		var s = sources.get(key);

		if (s === undefined) {
			if (view ? view.has(key) : Map.prototype.has.call(this, key)) {
				s = this.#source(0);

				if (DEV) {
					tag(s, `SvelteMap get(${label(key)})`);
				}

				sources.set(key, s);
			} else {
				// We should always track the version in case
				// the Map ever gets this key in the future.
				get(this.#version);
				return false;
			}
		}

		get(s);
		return true;
	}

	/**
	 * @param {(value: V, key: K, map: Map<K, V>) => void} callbackfn
	 * @param {any} [this_arg]
	 */
	forEach(callbackfn, this_arg) {
		get(this.#version);
		var view = read_map(this);
		if (view) view.forEach(callbackfn, this_arg);
		else Map.prototype.forEach.call(this, callbackfn, this_arg);
	}

	/** @param {K} key */
	get(key) {
		var view = read_map(this);
		var sources = this.#sources;
		var s = sources.get(key);

		if (s === undefined) {
			if (view ? view.has(key) : Map.prototype.has.call(this, key)) {
				s = this.#source(0);

				if (DEV) {
					tag(s, `SvelteMap get(${label(key)})`);
				}

				sources.set(key, s);
			} else {
				// We should always track the version in case
				// the Map ever gets this key in the future.
				get(this.#version);
				return undefined;
			}
		}

		get(s);
		return view ? view.get(key) : Map.prototype.get.call(this, key);
	}

	/**
	 * @param {K} key
	 * @param {V} value
	 * */
	getOrInsert(key, value) {
		var view = read_map(this);
		if (!(view ? view.has(key) : Map.prototype.has.call(this, key))) {
			this.set(key, value);
		}
		return /** @type {V} */ (this.get(key));
	}

	/**
	 * @param {K} key
	 * @param {(key: K) => V} callback
	 */
	getOrInsertComputed(key, callback) {
		if (typeof callback !== 'function') {
			throw new TypeError('callback must be a function');
		}

		var view = read_map(this);
		if (!(view ? view.has(key) : Map.prototype.has.call(this, key))) {
			check_mutation(this.#version);
			// Native Map normalizes -0 to +0 before invoking the callback.
			if (key === 0) key = /** @type {K} */ (0);
			this.set(key, callback(key));
		}

		return /** @type {V} */ (this.get(key));
	}

	/**
	 * @param {K} key
	 * @param {V} value
	 * */
	set(key, value) {
		var s = this.#sources.get(key);
		var prev_res = super.get(key);
		var existed = super.has(key);

		check_mutation(this.#version);

		var res = this;

		mutate_map(this, () => {
			res = super.set(key, value);
		});

		if (!existed || prev_res !== value) {
			// Eager effects must observe all of the map's sources changing together.
			if (eager_effects_used) defer_eager_effects();

			if (!existed) {
				unchecked_set(this.#size, super.size);
			} else if (s !== undefined) {
				unchecked_increment(s);
			}
			unchecked_increment(this.#version);
			if (eager_effects_used) flush_deferred_eager_effects();
		}

		return res;
	}

	/** @param {K} key */
	delete(key) {
		var sources = this.#sources;
		var s = sources.get(key);

		check_mutation(this.#version);

		var res = false;

		mutate_map(this, () => {
			res = super.delete(key);
		});

		if (res) {
			if (eager_effects_used) defer_eager_effects();

			if (s !== undefined) {
				sources.delete(key);
				unchecked_set(s, -1);
			}

			unchecked_set(this.#size, super.size);
			unchecked_increment(this.#version);
			if (eager_effects_used) flush_deferred_eager_effects();
		}

		return res;
	}

	clear() {
		check_mutation(this.#version);

		if (super.size === 0) {
			return;
		}
		// Clear first, so we get nice console.log outputs with $inspect
		mutate_map(this, () => {
			super.clear();
		});
		var sources = this.#sources;
		if (eager_effects_used) defer_eager_effects();

		unchecked_set(this.#size, 0);
		for (var s of sources.values()) {
			unchecked_set(s, -1);
		}
		sources.clear();
		unchecked_increment(this.#version);
		if (eager_effects_used) flush_deferred_eager_effects();
	}

	keys() {
		get(this.#size);
		var view = read_map(this);
		if (view) return view.keys();
		return Map.prototype.keys.call(this);
	}

	values() {
		get(this.#version);
		var view = read_map(this);
		if (view) return view.values();
		return Map.prototype.values.call(this);
	}

	entries() {
		get(this.#version);
		var view = read_map(this);
		if (view) return view.entries();
		return Map.prototype.entries.call(this);
	}

	[Symbol.iterator]() {
		return this.entries();
	}

	get size() {
		get(this.#size);
		var view = read_map(this);
		if (view) return view.size;
		return super.size;
	}
}
