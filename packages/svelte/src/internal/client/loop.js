/** @import { TaskCallback, Task, TaskEntry } from '#client' */
import { can_tick, raf } from './timing.js';
import { noop } from '../shared/utils.js';

// TODO move this into timing.js where it probably belongs

// Aborting the last task doesn't cancel its pending frame.
function schedule() {
	if (!raf.scheduled) {
		raf.tick(run_tasks);
		raf.scheduled = true;
	}
}

/**
 * @returns {void}
 */
function run_tasks() {
	raf.scheduled = false;

	// use `raf.now()` instead of the `requestAnimationFrame` callback argument, because
	// otherwise things can get wonky https://github.com/sveltejs/svelte/pull/14541
	const now = raf.now();

	raf.tasks.forEach((task) => {
		if (!task.c(now)) {
			raf.tasks.delete(task);
			task.f();
		}
	});

	if (raf.tasks.size !== 0) {
		schedule();
	}
}

/**
 * Creates a new task that runs on each raf frame
 * until it returns a falsy value or is aborted
 * @param {TaskCallback} callback
 * @returns {Task}
 */
export function loop(callback) {
	if (!can_tick()) {
		return { promise: new Promise(noop), abort: noop };
	}

	/** @type {TaskEntry} */
	let task;

	schedule();

	return {
		promise: new Promise((fulfill) => {
			raf.tasks.add((task = { c: callback, f: fulfill }));
		}),
		abort() {
			raf.tasks.delete(task);
		}
	};
}
