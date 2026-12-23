/** @import { TaskCallback, Task, TaskEntry } from '#client' */
import { raf } from './timing.js';

// TODO move this into timing.js where it probably belongs

/**
 * The callback of the latest requested chain of frames. Aborting every task leaves a frame
 * requested, and the next `loop()` requests another one, so an earlier chain must stop
 * instead of running alongside it
 * @type {(() => void) | null}
 */
let current_frame = null;

/**
 * @returns {void}
 */
function run_tasks() {
	// use `raf.now()` instead of the `requestAnimationFrame` callback argument, because
	// otherwise things can get wonky https://github.com/sveltejs/svelte/pull/14541
	const now = raf.now();
	const frame = current_frame;

	var errors = /** @type {unknown[] | null} */ (null);

	raf.tasks.forEach((task) => {
		try {
			if (task.c(now)) return;
		} catch (error) {
			// drop a task that throws (e.g. a transition's `tick`), as if aborted,
			// so that it doesn't stop the other tasks or the loop itself
			raf.tasks.delete(task);
			(errors ??= []).push(error);
			return;
		}

		raf.tasks.delete(task);
		task.f();
	});

	// unless a task stopped every task and started a new chain, which has requested its own frame
	if (raf.tasks.size !== 0 && current_frame === frame) {
		raf.tick(/** @type {() => void} */ (current_frame));
	}

	if (errors !== null) {
		for (let i = 1; i < errors.length; i += 1) {
			let error = errors[i];
			queueMicrotask(() => {
				throw error;
			});
		}

		throw errors[0];
	}
}

/**
 * Starts a new chain of frames. Kept out of `loop()` so that `current_frame`, which outlives the
 * chain, doesn't keep the task that started it alive
 */
function request_frame() {
	const frame = () => {
		if (frame === current_frame) run_tasks();
	};

	current_frame = frame;
	raf.tick(frame);
}

/**
 * Creates a new task that runs on each raf frame
 * until it returns a falsy value or is aborted
 * @param {TaskCallback} callback
 * @returns {Task}
 */
export function loop(callback) {
	/** @type {TaskEntry} */
	let task;

	if (raf.tasks.size === 0) {
		request_frame();
	}

	return {
		promise: new Promise((fulfill) => {
			raf.tasks.add((task = { c: callback, f: fulfill }));
		}),
		abort() {
			raf.tasks.delete(task);
		}
	};
}
