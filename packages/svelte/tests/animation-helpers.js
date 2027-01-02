import { flushSync } from 'svelte';
import { raf as svelte_raf } from 'svelte/internal/client';
import { queue_micro_task } from '../src/internal/client/dom/task.js';

export const raf = {
	/** @type {Set<Animation>} */
	animations: new Set(),
	/** @type {Array<(n: number) => void>} */
	ticks: [],
	tick,
	time: 0,
	reset() {
		this.time = 0;
		this.animations.clear();
		this.ticks.length = 0;

		svelte_raf.tick = (f) => {
			raf.ticks.push(f);
		};
		svelte_raf.now = () => raf.time;
		svelte_raf.scheduled = false;
		svelte_raf.tasks.clear();
	}
};

/**
 * @param {number} time
 */
function tick(time) {
	raf.time = time;
	flushSync();
	for (const animation of raf.animations) {
		animation._update();
	}
	for (const tick of raf.ticks.splice(0)) {
		tick(raf.time);
	}
}

class Animation {
	#keyframes;
	#duration;
	#delay;
	#fill;

	#offset = raf.time;

	/** @type {Set<string>} */
	#applied_props = new Set();

	/** @type {Function} */
	#onfinish = () => {};

	/** @type {Function} */
	#oncancel = () => {};

	target;
	currentTime = 0;
	startTime = 0;
	playState = 'running';

	/**
	 * @param {HTMLElement} target
	 * @param {Keyframe[] | PropertyIndexedKeyframes | null} keyframes
	 * @param {number | KeyframeAnimationOptions | undefined} options
	 */
	constructor(target, keyframes, options) {
		this.target = target;
		this.#keyframes = Array.isArray(keyframes) ? keyframes : [];
		if (typeof options === 'number') {
			this.#duration = options;
			this.#delay = 0;
			this.#fill = 'none';
		} else {
			const { duration = 0, delay = 0, fill = 'none' } = options ?? {};
			if (typeof duration === 'object') {
				this.#duration = 0;
			} else {
				this.#duration = Math.round(+duration);
			}
			this.#delay = delay;
			this.#fill = fill;
		}
	}

	_update() {
		if (this.playState !== 'running') return;

		this.currentTime = raf.time - this.#offset - this.#delay;
		if (this.currentTime < 0) return;

		const target_frame = this.#duration === 0 ? 1 : this.currentTime / this.#duration;
		this.#apply_keyframe(target_frame);

		if (this.currentTime >= this.#duration) {
			this.currentTime = this.#duration;
			this.playState = 'finished';

			if (this.#fill !== 'forwards' && this.#fill !== 'both') {
				this.#clear_styles();
				raf.animations.delete(this);
			}

			this.#onfinish();
		}
	}

	/**
	 * @param {number} t
	 */
	#apply_keyframe(t) {
		if (this.#keyframes.length === 0) return;

		const n = Math.min(1, Math.max(0, t)) * (this.#keyframes.length - 1);

		const lower = this.#keyframes[Math.floor(n)];
		const upper = this.#keyframes[Math.ceil(n)];

		let frame = lower;
		if (lower !== upper) {
			frame = {};

			for (const key in lower) {
				frame[key] = interpolate(
					/** @type {string} */ (lower[key]),
					/** @type {string} */ (upper[key]),
					n % 1
				);
			}
		}

		for (let prop in frame) {
			this.#applied_props.add(prop);
			// @ts-ignore
			this.target.style[prop] = frame[prop];
		}
	}

	#clear_styles() {
		for (const prop of this.#applied_props) {
			// @ts-ignore
			this.target.style[prop] = null;
		}
		this.#applied_props.clear();
	}

	cancel() {
		this.#clear_styles();
		// @ts-ignore
		this.currentTime = null;
		// @ts-ignore
		this.startTime = null;

		this.playState = 'idle';
		this.#oncancel();
		raf.animations.delete(this);
	}

	/** @param {() => void} fn */
	set onfinish(fn) {
		this.#onfinish = () => {
			fn();
			this.#onfinish = () => {};
		};

		if (this.playState === 'finished') {
			queue_micro_task(() => {
				if (this.playState === 'finished') {
					this.#onfinish();
				}
			});
		}
	}

	/** @param {() => void} fn */
	set oncancel(fn) {
		this.#oncancel = () => {
			fn();
			this.#oncancel = () => {};
		};
	}
}

/**
 * @param {string} a
 * @param {string} b
 * @param {number} p
 */
function interpolate(a, b, p) {
	if (a === b) return a;

	const fallback = p < 0.5 ? a : b;

	const a_match = a.match(/[\d.]+|[^\d.]+/g);
	const b_match = b.match(/[\d.]+|[^\d.]+/g);

	if (!a_match || !b_match) return fallback;
	if (a_match.length !== b_match.length) return fallback;

	let result = '';

	for (let i = 0; i < a_match.length; i += 2) {
		const a_num = parseFloat(a_match[i]);
		const b_num = parseFloat(b_match[i]);
		result += a_num + (b_num - a_num) * p;

		if (a_match[i + 1] !== b_match[i + 1]) {
			// bail
			return fallback;
		}

		result += a_match[i + 1] ?? '';
	}

	return result;
}

/**
 * @param {Keyframe[]} keyframes
 * @param {{duration: number, delay: number}} options
 * @returns {globalThis.Animation}
 */
// @ts-ignore
HTMLElement.prototype.animate = function (keyframes, options) {
	const animation = new Animation(this, keyframes, options);
	raf.animations.add(animation);
	animation._update();
	// @ts-ignore
	return animation;
};

// @ts-ignore
HTMLElement.prototype.getAnimations = function () {
	return Array.from(raf.animations).filter((animation) => animation.target === this);
};
