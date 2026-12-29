import { on } from 'svelte/events';
import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target, dispatch_event, logs }) {
		for (const node of target.children.filter(
			(/** @type {any} */ node) => node.type === 'element'
		)) {
			dispatch_event(node, 'pointerdown');
			flushSync();
			dispatch_event(node, 'pointermove');
			dispatch_event(node, 'pointerup');
			dispatch_event(node, 'pointermove');
		}
		assert.deepEqual(logs, ['move', 'move']);

		const div = target.children.find((/** @type {any} */ node) => node.name === 'div');
		await Promise.resolve();
		const stop = on(div, 'pointermove', () => logs.push('async'));
		dispatch_event(div, 'pointermove');

		await new Promise((resolve) => setTimeout(resolve));
		stop();
		dispatch_event(div, 'pointermove');

		await new Promise((resolve, reject) => {
			setTimeout(() => {
				try {
					const stop_timer = on(div, 'pointermove', () => logs.push('timer'));
					dispatch_event(div, 'pointermove');
					stop_timer();
					dispatch_event(div, 'pointermove');
					resolve(undefined);
				} catch (error) {
					reject(error);
				}
			});
		});

		assert.deepEqual(logs, ['move', 'move', 'async', 'timer']);
		assert.equal(div.listeners.pointermove.length, 0);
	}
});
