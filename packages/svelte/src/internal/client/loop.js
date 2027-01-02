/** @import { TaskCallback, Task, TaskEntry } from '#client' */
import { can_tick, raf } from './timing.js';
import { noop } from '../shared/utils.js';

// TODO move this into timing.js where it probably belongs

/**
 * @returns {void}
 */
function run_tasks() {
	// use `raf.now()` instead of the `requestAnimationFrame` callback argument, because
	// otherwise things can get wonky https://github.com/sveltejs/svelte/pull/14541
	const now = raf.now();

	raf.tasks.forEach((task) => {
		try {
			if (!task.c(now)) {
				raf.tasks.delete(task);
				task.f();
			}
		} catch (error) {
			raf.tasks.delete(task);
			// Rethrow after the other tasks have run and the next frame has been scheduled.
			queueMicrotask(() => {
				throw error;
			});
		}
	});

	if (raf.tasks.size !== 0) {
		raf.tick(run_tasks);
	}
}

/**
 * Creates a new task that runs on each raf frame
 * until it returns a falsy value, throws or is aborted
 * @param {TaskCallback} callback
 * @returns {Task}
 */
export function loop(callback) {
	if (!can_tick()) {
		return { promise: new Promise(noop), abort: noop };
	}

	/** @type {TaskEntry} */
	let task;

	if (raf.tasks.size === 0) {
		raf.tick(run_tasks);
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
