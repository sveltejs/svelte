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
import { get, set_untracking, untracking, update_version } from '../internal/client/runtime.js';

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
	#untracking = false;

	/**
	 * @param {Iterable<readonly [K, V]> | null | undefined} [value]
	 */
	constructor(value) {
		super();

		this.#untracking = untracking;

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
	 * we use `state` (restoring the instance's creation-time `untracking` state) so it behaves
	 * like an eagerly created source. Otherwise we use `source` so it will be a dependency.
	 *
	 * @template T
	 * @param {T} value
	 * @returns {Source<T>}
	 */
	#source(value) {
		if (update_version !== this.#update_version) {
			return source(value);
		}

		if (untracking === this.#untracking) {
			return state(value);
		}

		var previous_untracking = untracking;
		set_untracking(this.#untracking);
		var s = state(value);
		set_untracking(previous_untracking);
		return s;
	}

	/** @param {K} key */
	has(key) {
		var sources = this.#sources;
		var s = sources.get(key);

		if (s === undefined) {
			if (super.has(key)) {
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
		super.forEach(callbackfn, this_arg);
	}

	/** @param {K} key */
	get(key) {
		var sources = this.#sources;
		var s = sources.get(key);

		if (s === undefined) {
			if (super.has(key)) {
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
		return super.get(key);
	}

	/**
	 * @param {K} key
	 * @param {V} value
	 * */
	getOrInsert(key, value) {
		if (!super.has(key)) {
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

		if (!super.has(key)) {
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

		var res = super.set(key, value);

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

		var res = super.delete(key);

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
		super.clear();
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
		return super.keys();
	}

	values() {
		get(this.#version);
		return super.values();
	}

	entries() {
		get(this.#version);
		return super.entries();
	}

	[Symbol.iterator]() {
		return this.entries();
	}

	get size() {
		get(this.#size);
		return super.size;
	}
}
