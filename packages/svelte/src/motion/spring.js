/** @import { Task } from '#client' */
/** @import { TickContext } from './private.js' */
/** @import { Spring as SpringStore, SpringOptions, SpringUpdateOptions } from './public.js' */
import { writable } from '../store/shared/index.js';
import { loop } from '../internal/client/loop.js';
import { raf } from '../internal/client/timing.js';
import { is_date } from './utils.js';
import { current_batch } from '../internal/client/reactivity/batch.js';
import { set, state } from '../internal/client/reactivity/sources.js';
import { render_effect } from '../internal/client/reactivity/effects.js';
import { tag } from '../internal/client/dev/tracing.js';
import { get, untrack } from '../internal/client/runtime.js';
import {
	deferred,
	define_property,
	get_descriptor,
	has_own_property,
	noop
} from '../internal/shared/utils.js';
import { DEV } from 'esm-env';

/**
 * @param {any} value
 * @param {string} key
 */
function own(value, key) {
	return value != null && has_own_property.call(value, key) ? value[key] : undefined;
}

/**
 * Copy the target's shape, keeping existing positions when a step is still in progress.
 * @template T
 * @param {T} value
 * @param {any} [current]
 * @returns {T}
 */
function snap(value, current) {
	if (Array.isArray(value)) {
		return /** @type {T} */ (value.map((v, i) => snap(v, current?.[i])));
	} else if (value !== null && typeof value === 'object' && !is_date(value)) {
		const copy = { ...value };
		for (const key of Object.keys(copy)) {
			// @ts-ignore
			copy[key] = snap(copy[key], own(current, key));
		}
		return /** @type {T} */ (copy);
	}

	return current ?? value;
}

/**
 * @template T
 * @param {TickContext} ctx
 * @param {T} last_value
 * @param {T} current_value
 * @param {T} target_value
 * @param {any} pending Velocity for the current step
 * @returns {any}
 */
function tick_spring(ctx, last_value, current_value, target_value, pending) {
	if (current_value == null) {
		if (ctx.complete) return snap(target_value);
		if (last_value != null) ctx.reinserted = true;
		return;
	}
	last_value ??= current_value;

	if (typeof current_value === 'number' || is_date(current_value)) {
		// @ts-ignore
		const delta = target_value - current_value;
		// @ts-ignore
		const velocity = current_value - last_value;
		const spring = ctx.opts.stiffness * delta;
		const damper = ctx.opts.damping * velocity;
		const acceleration = (spring - damper) * ctx.inv_mass;
		// Integrate each target's force for only the part of the step for which it applied.
		const d = (pending ?? velocity) + acceleration * ctx.dt;
		if (!ctx.complete) {
			if (delta || velocity || d) ctx.settled = false;
			return d;
		}
		const next = +current_value + d;
		const date = typeof target_value !== 'number' && is_date(target_value);
		if (date) {
			ctx.has_dates = true;
			// A timestamp may be too large to represent the final fraction of a millisecond.
			if (d !== 0 && next === +current_value && Math.abs(delta) <= 1) return target_value;
		}
		if (Math.abs(d) < ctx.opts.precision && Math.abs(delta) < ctx.opts.precision) {
			return target_value; // settled
		} else {
			ctx.settled = false; // signal loop to keep ticking
			// Only round dates for display. Rounding the step also changes the next velocity.
			return next;
		}
	} else if (Array.isArray(current_value)) {
		// @ts-ignore
		return target_value.map((target, i) =>
			// @ts-ignore
			tick_spring(ctx, last_value[i], current_value[i], target, pending?.[i])
		);
	} else if (typeof current_value === 'object') {
		const next_value = { .../** @type {Record<string, any>} */ (target_value) };
		for (const k of Object.keys(next_value)) {
			next_value[k] = tick_spring(
				ctx,
				own(last_value, k),
				own(current_value, k),
				next_value[k],
				own(pending, k)
			);
		}
		// @ts-ignore
		return next_value;
	} else {
		throw new Error(`Cannot spring ${typeof current_value} values`);
	}
}

/**
 * @param {any} previous Null when coasting at constant velocity
 * @param {any} value
 * @param {any} velocity
 * @param {number} elapsed
 * @param {any} [shape] Output shape, omitted when computing the origin of a coasting step
 * @returns {any}
 */
function sample(previous, value, velocity, elapsed, shape) {
	if (value == null) return snap(shape);
	if (typeof value === 'number' || is_date(value)) {
		const d = velocity ?? 0;
		// Interpolate the 60 Hz response without moving against the accumulated velocity.
		const start_velocity = previous == null ? d : +value - previous;
		const moved = d - (1 - elapsed) * start_velocity;
		const position = +value + clamp(moved, Math.min(0, d), Math.max(0, d));
		if (shape === undefined) return position - elapsed * d;
		return typeof shape !== 'number' && is_date(shape) ? new Date(position) : position;
	}
	const target = shape ?? value;
	if (Array.isArray(target)) {
		return target.map((v, i) =>
			sample(
				previous == null ? null : (previous[i] ?? value[i]),
				value[i],
				velocity?.[i],
				elapsed,
				shape === undefined ? undefined : v
			)
		);
	}

	const result = { ...target };
	for (const key of Object.keys(result)) {
		const current = own(value, key);
		const last = previous == null ? null : (own(previous, key) ?? current);
		result[key] = sample(
			last,
			current,
			own(velocity, key),
			elapsed,
			shape === undefined ? undefined : result[key]
		);
	}
	return result;
}

/**
 * Hold the target's value until the next set, even when it reuses an object.
 * Don't invoke getters before a step actually needs the target.
 * @param {any} value
 * @param {boolean} [defer]
 * @returns {any}
 */
function snapshot_target(value, defer = false) {
	if (value === null || typeof value !== 'object') return value;
	if (is_date(value)) return new Date(+value);

	const keys = Object.keys(value);
	if (defer && keys.some((key) => get_descriptor(value, key)?.get)) {
		const copy = Array.isArray(value) ? new Array(value.length) : {};
		for (const key of keys) {
			const prop = get_descriptor(value, key);
			if (!prop) continue;
			if ('value' in prop) prop.value = snapshot_target(prop.value, true);
			else prop.get = () => value[key];
			define_property(copy, key, prop);
		}
		return copy;
	}

	const copy = Array.isArray(value) ? value.slice() : { ...value };
	for (const key of keys) copy[key] = snapshot_target(copy[key], defer);
	return copy;
}

/** @template T */
class SpringMotion {
	time = 0;
	origin = 0;
	elapsed = 0;
	budget = 2;
	inv_mass = 1;
	recovery = 0;
	coasting = false;
	has_dates = false;
	settled = true;
	/** @type {(() => void) | null} */
	finish = null;
	/** @type {any} */
	velocity;
	/** @type {TickContext['opts'][]} */
	pending_opts = [];

	/**
	 * @param {T} value
	 * @param {TickContext['opts']} opts
	 */
	constructor(value, opts) {
		this.previous = this.current = this.last_target = value;
		this.opts = opts;
	}

	/**
	 * @param {keyof TickContext['opts']} key
	 * @param {number} value
	 */
	configure(key, value) {
		if (this.opts[key] === value) return;
		if (!this.settled) {
			// Keep the parameters of steps already in progress without reading the target.
			// At most two steps and a partial step can be outstanding between frames.
			const elapsed = this.update_time(raf.now());
			while (this.pending_opts.length < elapsed - 1e-9) this.pending_opts.push(this.opts);
		}
		this.opts = { ...this.opts, [key]: value };
	}

	/** @param {T} value */
	set_target(value) {
		this.last_target =
			value !== null && typeof value === 'object'
				? untrack(() => snapshot_target(value, true))
				: value;
		this.settled = false;
	}

	start() {
		this.time = this.origin = (raf.now() * 60) / 1000;
	}

	/** @param {T} value */
	reset(value) {
		this.inv_mass = 1;
		this.recovery = 0;
		this.coasting = false;
		this.previous = this.current = this.last_target = value;
		this.velocity = undefined;
		this.elapsed = 0;
		this.has_dates = false;
		this.budget = 2;
		this.pending_opts.length = 0;
		this.settled = true;
		this.finish = null;
	}

	/** @param {number} recovery */
	release(recovery) {
		if (this.elapsed && this.velocity === undefined) {
			// A second release at rest has no velocity to carry into the next step.
			this.reset(this.current);
			this.origin = this.time;
		} else if (this.elapsed && !this.coasting) {
			this.coasting = true;
			// Continue from the visible position at the velocity accumulated so far.
			this.current = untrack(() =>
				sample(this.previous, this.current, this.velocity, this.elapsed)
			);
		}
		this.inv_mass = 0;
		this.recovery = recovery;
	}

	/** @param {number} now */
	update_time(now) {
		// All times are in 60 Hz steps. Cap the total between rendered frames at 1/30 s.
		now = Math.max((now * 60) / 1000, this.time);
		const dt = Math.min(this.budget, now - this.time);
		this.origin += now - this.time - dt;
		this.budget -= dt;
		this.time = now;
		return now - this.origin;
	}

	/**
	 * @param {number} now
	 * @param {T} target
	 * @param {boolean} [rendering] Leave a fractional preview uncommitted
	 */
	advance(now, target = this.last_target, rendering = false) {
		let elapsed = this.update_time(now);
		// A displayed value can reflect a change made in place since the last set.
		if (rendering && target !== null && typeof target === 'object') {
			target = this.last_target = snapshot_target(target);
			// A subscriber can start this spring in the current frame. Apply the
			// new shape without moving existing entries before time has passed.
			if (elapsed <= 1e-9) {
				this.current = snap(target, this.current);
				// Don't carry a removed entry's velocity into a later insertion.
				this.previous = snap(this.current, this.previous);
			}
		}
		while (elapsed - this.elapsed > 1e-9 && !this.settled) {
			const complete = elapsed >= 1 - 1e-9;
			const ctx = {
				inv_mass: this.coasting ? 0 : Math.min(this.inv_mass + this.recovery, 1),
				opts: this.pending_opts[0] ?? this.opts,
				dt: (complete ? 1 : elapsed) - this.elapsed,
				complete,
				settled: true,
				has_dates: false,
				reinserted: false
			};
			// A stationary preview already published the target. Only its recovery clock is running.
			const next = this.finish
				? tick_spring(ctx, this.previous, this.current, target, this.velocity)
				: this.current;
			if (!complete) {
				// After a release, even a stationary step has mass to recover. A preview cannot finish it.
				if (ctx.settled && this.inv_mass === 1) {
					this.reset(snap(target));
					break;
				}
				// A display sample must not introduce rounding errors into the next step.
				if (rendering) {
					if (ctx.settled) {
						this.previous = this.current = target;
						this.velocity = undefined;
						this.finish = null;
					}
					return next;
				}
				// Drop positions of removed entries before reusing their keys, so the new
				// entries start at rest without losing the velocity of the others.
				if (ctx.reinserted) this.previous = snap(this.current, this.previous);
				// Keep new entries as the starting positions if the target changes mid-step.
				if (typeof target === 'object') this.current = snap(target, this.current);
				this.velocity = ctx.settled ? undefined : next;
				this.elapsed = elapsed;
				break;
			}
			if (this.pending_opts.length) this.pending_opts.shift();
			this.inv_mass = ctx.inv_mass;
			this.coasting = false;
			this.origin++;
			elapsed--;
			this.previous = this.current;
			this.current = next;
			this.velocity = undefined;
			this.elapsed = 0;
			this.has_dates = ctx.has_dates;
			this.settled = ctx.settled;
		}
		if (this.settled) {
			this.origin = this.time;
			this.last_target = this.current;
			this.pending_opts.length = 0;
		}
		return this.velocity;
	}

	/**
	 * @param {number} now
	 * @param {T} target
	 * @param {(value: T) => void} publish
	 */
	render(now, target, publish) {
		const finish = this.finish;
		const velocity = finish ? this.advance(now, target, true) : this.advance(now);
		this.budget = 2;
		if (!finish) return;
		if (this.settled) this.finish = null;

		const elapsed = Math.max(0, this.time - this.origin);
		const previous = this.coasting ? null : this.previous;
		publish(
			this.settled || (!elapsed && !this.has_dates)
				? this.current
				: sample(previous, this.current, velocity, elapsed, this.last_target)
		);

		// Publish first. A subscriber can synchronously set another target.
		if (!this.finish) queueMicrotask(finish);
	}
}

/**
 * The spring function in Svelte creates a store whose value is animated, with a motion that simulates the behavior of a spring. This means when the value changes, instead of transitioning at a steady rate, it "bounces" like a spring would, depending on the physics parameters provided. This adds a level of realism to the transitions and can enhance the user experience.
 *
 * @deprecated Use [`Spring`](https://svelte.dev/docs/svelte/svelte-motion#Spring) instead
 * @template [T=any]
 * @param {T} [value]
 * @param {SpringOptions} [opts]
 * @returns {SpringStore<T>}
 */
export function spring(value, opts = {}) {
	const store = writable(value);
	const { stiffness = 0.15, damping = 0.8, precision = 0.01 } = opts;
	let target_value = /** @type {T} */ (value);
	const motion = new SpringMotion(target_value, { stiffness, damping, precision });
	/** @type {Task | null} */
	let task;
	/** @type {object} */
	let current_token;

	let cancel_task = false;

	/**
	 * @param {T} new_value
	 * @param {SpringUpdateOptions} opts
	 * @returns {Promise<void>}
	 */
	function set(new_value, opts = {}) {
		const hard = value == null || opts.hard || (spring.stiffness >= 1 && spring.damping >= 1);
		if (task && !cancel_task && !hard) {
			untrack(() => motion.advance(raf.now()));
		}
		target_value = new_value;
		const token = (current_token = {});
		if (hard) {
			cancel_task = true; // cancel any running animation
			motion.reset(new_value);
			store.set((value = target_value));
			return Promise.resolve();
		} else if (opts.soft) {
			const rate = opts.soft === true ? 0.5 : +opts.soft;
			motion.release(1 / (rate * 60));
		}
		if (!task || cancel_task) motion.start();
		motion.set_target(new_value);
		cancel_task = false;
		if (!task) {
			const publish = (/** @type {T} */ next) => store.set((value = next));
			task = loop((now) => {
				if (cancel_task) {
					cancel_task = false;
					task = null;
					return false;
				}
				motion.render(now, target_value, publish);
				if (motion.settled) task = null;
				return !motion.settled;
			});
		}
		return new Promise((fulfil) => {
			motion.finish = () => {
				if (token === current_token) fulfil();
			};
		});
	}
	/** @type {SpringStore<T>} */
	// @ts-expect-error - class-only properties are missing
	const spring = {
		set,
		update: (fn, opts) => set(fn(target_value, /** @type {T} */ (value)), opts),
		subscribe: store.subscribe,
		stiffness,
		damping,
		precision
	};
	// Observe writes to the store's own data properties. A wrapper or a
	// derived object can receive an assignment without changing the store.
	return new Proxy(spring, {
		defineProperty(target, key, descriptor) {
			if (!Reflect.defineProperty(target, key, descriptor)) return false;
			if (
				'value' in descriptor &&
				(key === 'stiffness' || key === 'damping' || key === 'precision')
			) {
				motion.configure(key, descriptor.value);
			}
			return true;
		}
	});
}

/**
 * A wrapper for a value that behaves in a spring-like fashion. Changes to `spring.target` will cause `spring.current` to
 * move towards it over time, taking account of the `spring.stiffness` and `spring.damping` parameters.
 *
 * ```svelte
 * <script>
 * 	import { Spring } from 'svelte/motion';
 *
 * 	const spring = new Spring(0);
 * </script>
 *
 * <input type="range" bind:value={spring.target} />
 * <input type="range" value={spring.current} disabled />
 * ```
 * @template T
 * @since 5.8.0
 */
export class Spring {
	#stiffness = state(0.15);
	#damping = state(0.8);
	#precision = state(0.01);

	#current;
	#target;

	#motion;

	/** @type {import('../internal/client/types').Task | null} */
	#task = null;

	/** @type {ReturnType<typeof deferred> | null} */
	#deferred = null;

	/**
	 * @param {T} value
	 * @param {SpringOptions} [options]
	 */
	constructor(value, options = {}) {
		this.#current = DEV ? tag(state(value), 'Spring.current') : state(value);
		this.#target = DEV ? tag(state(value), 'Spring.target') : state(value);

		if (typeof options.stiffness === 'number') this.#stiffness.v = clamp(options.stiffness, 0, 1);
		if (typeof options.damping === 'number') this.#damping.v = clamp(options.damping, 0, 1);
		if (typeof options.precision === 'number') this.#precision.v = options.precision;

		this.#motion = new SpringMotion(value, {
			stiffness: this.#stiffness.v,
			damping: this.#damping.v,
			precision: this.#precision.v
		});

		if (DEV) {
			tag(this.#stiffness, 'Spring.stiffness');
			tag(this.#damping, 'Spring.damping');
			tag(this.#precision, 'Spring.precision');
			tag(this.#current, 'Spring.current');
			tag(this.#target, 'Spring.target');
		}
	}

	/**
	 * Create a spring whose value is bound to the return value of `fn`. This must be called
	 * inside an effect root (for example, during component initialisation).
	 *
	 * ```svelte
	 * <script>
	 * 	import { Spring } from 'svelte/motion';
	 *
	 * 	let { number } = $props();
	 *
	 * 	const spring = Spring.of(() => number);
	 * </script>
	 * ```
	 * @template U
	 * @param {() => U} fn
	 * @param {SpringOptions} [options]
	 */
	static of(fn, options) {
		const spring = new Spring(fn(), options);

		render_effect(() => {
			spring.set(fn());
		});

		return spring;
	}

	/** @param {T} value */
	#update(value) {
		set(this.#target, value);

		this.#motion.set_target(value);

		if (!this.#task) {
			this.#motion.start();
			const publish = (/** @type {T} */ next) => set(this.#current, next);
			this.#task = loop((now) => {
				this.#motion.render(now, this.#target.v, publish);
				if (this.#motion.settled) this.#task = null;
				return !this.#motion.settled;
			});
		}
	}

	/**
	 * Sets `spring.target` to `value` and returns a `Promise` that resolves if and when `spring.current` catches up to it.
	 *
	 * If `options.instant` is `true`, `spring.current` immediately matches `spring.target`.
	 *
	 * If `options.preserveMomentum` is provided, the spring will continue on its current trajectory for
	 * the specified number of milliseconds. This is useful for things like 'fling' gestures.
	 *
	 * @param {T} value
	 * @param {SpringUpdateOptions} [options]
	 */
	set(value, options) {
		this.#deferred?.reject(new Error('Aborted'));

		if (options?.instant || this.#current.v == null) {
			this.#deferred = null;
			this.#task?.abort();
			this.#task = null;
			set(this.#current, set(this.#target, value));
			this.#motion.reset(value);
			return Promise.resolve();
		}

		if (this.#task) {
			untrack(() => this.#motion.advance(raf.now()));
		}
		if (options?.preserveMomentum) {
			this.#motion.release(1000 / (options.preserveMomentum * 60));
		}

		var d = (this.#deferred = deferred());
		d.promise.catch(noop);

		this.#motion.finish = () => {
			if (d !== this.#deferred) return;
			this.#deferred = null;
			d.resolve(undefined);
		};
		this.#update(value);

		return d.promise;
	}

	/**
	 * @param {keyof TickContext['opts']} key
	 * @param {{ v: number }} source
	 */
	#configure(key, source) {
		// A fork updates the committed value without running the setter again.
		if (current_batch?.is_fork) {
			current_batch.oncommit(() => this.#motion.configure(key, source.v));
		} else {
			this.#motion.configure(key, source.v);
		}
	}

	get current() {
		return get(this.#current);
	}

	get damping() {
		return get(this.#damping);
	}

	set damping(v) {
		set(this.#damping, clamp(v, 0, 1));
		this.#configure('damping', this.#damping);
	}

	get precision() {
		return get(this.#precision);
	}

	set precision(v) {
		set(this.#precision, v);
		this.#configure('precision', this.#precision);
	}

	get stiffness() {
		return get(this.#stiffness);
	}

	set stiffness(v) {
		set(this.#stiffness, clamp(v, 0, 1));
		this.#configure('stiffness', this.#stiffness);
	}

	get target() {
		return get(this.#target);
	}

	set target(v) {
		this.set(v);
	}
}

/**
 * @param {number} n
 * @param {number} min
 * @param {number} max
 */
function clamp(n, min, max) {
	return Math.max(min, Math.min(max, n));
}
