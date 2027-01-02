import { flushSync } from 'svelte';
import { test, ok } from '../../assert';

export default test({
	test({ assert, target }) {
		const [first, second, third] = target.querySelectorAll('input');
		const [swap, promote] = target.querySelectorAll('button');
		ok(swap && promote);

		first.focus();
		first.setSelectionRange(1, 4);
		let blurs = 0;
		first.addEventListener('blur', () => (blurs += 1));

		flushSync(() => swap.click());

		const inputs = target.querySelectorAll('input');
		assert.equal(inputs[0], second);
		assert.equal(inputs[1], first);
		assert.equal(inputs[2], third);
		assert.equal(document.activeElement, first, 'The moved input keeps focus');
		assert.equal(first.selectionStart, 1);
		assert.equal(first.selectionEnd, 4);
		assert.equal(blurs, 0);
		assert.deepEqual(
			Array.from(target.querySelectorAll('small'), (element) => element.textContent),
			['second row', 'first row', 'third row']
		);

		third.focus();
		third.setSelectionRange(2, 5);
		blurs = 0;
		third.addEventListener('blur', () => (blurs += 1));

		flushSync(() => promote.click());

		const reordered = target.querySelectorAll('input');
		assert.equal(reordered[0], third);
		assert.equal(reordered[1], second);
		assert.equal(reordered[2], first);
		assert.equal(document.activeElement, third, 'The input moved to the front keeps focus');
		assert.equal(third.selectionStart, 2);
		assert.equal(third.selectionEnd, 5);
		assert.equal(blurs, 0);
	}
});
