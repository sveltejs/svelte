/** @import { TaskCallback, Task, TaskEntry } from '#client' */
import { raf } from './timing.js';

// TODO move this into timing.js where it probably belongs

/**
 * @returns {void}
 */
function run_tasks() {
	// use `raf.now()` instead of the `requestAnimationFrame` callback argument, because
	// otherwise things can get wonky https://github.com/sveltejs/svelte/pull/14541
	const now = raf.now();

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

	// set after `raf.tick`, which can throw (e.g. without `requestAnimationFrame`)
	raf.running = false;

	if (raf.tasks.size !== 0) {
		raf.tick(run_tasks);
		raf.running = true;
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
 * Creates a new task that runs on each raf frame
 * until it returns a falsy value or is aborted
 * @param {TaskCallback} callback
 * @returns {Task}
 */
export function loop(callback) {
	/** @type {TaskEntry} */
	let task;

	// a frame is still requested after every task was aborted, so don't request a second one
	if (!raf.running) {
		raf.tick(run_tasks);
		raf.running = true;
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
