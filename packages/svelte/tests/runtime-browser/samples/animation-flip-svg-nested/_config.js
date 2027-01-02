import { flushSync } from 'svelte';
import { assert_ok, test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [rows, columns] = target.querySelectorAll('button');
		const [row] = target.querySelectorAll('g');
		const [cell] = row.querySelectorAll('rect');

		for (const separate of [false, true]) {
			const before = cell.getBoundingClientRect();
			rows.click();
			if (separate) flushSync();
			columns.click();
			flushSync();

			await new Promise(requestAnimationFrame);
			await new Promise(requestAnimationFrame);

			// Only a simultaneous reorder includes the row's movement in the cell's delta.
			const animations = [row, cell].map((node) => {
				const [animation] = node.getAnimations();
				assert_ok(animation);
				animation.pause();
				animation.currentTime = 0;
				return animation;
			});

			const start = cell.getBoundingClientRect();
			assert.equal(start.left, before.left);
			assert.equal(start.top, before.top);
			for (const animation of animations) animation.cancel();
		}
	}
});
