import { tick } from 'svelte';
import { test } from '../../test';

/** @param {HTMLInputElement} input @param {string} value */
function type(input, value) {
	input.value = value;
	input.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

export default test({
	async test({ assert, target, instance }) {
		instance.resolve(0);
		await tick();

		const [input] = target.querySelectorAll('input');
		input.focus();

		// a value set in code resolves first and merges into the batch of the input's latest event
		type(input, 'a'); // 1
		await tick();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); // 2
		await tick();
		instance.resolve(2);
		await tick();
		instance.resolve(1);
		await tick();
		assert.equal(input.value, '');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p></p>');

		// the same when the input's latest batch merged into an older one of its own
		type(input, 'a'); // 3
		await tick();
		type(input, 'ab'); // 4
		await tick();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); // 5
		await tick();
		instance.resolve(5);
		await tick();
		instance.resolve(3);
		await tick();
		instance.resolve(4);
		await tick();
		assert.equal(input.value, '');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p></p>');

		// an older value must not overwrite newer typing, also when a later batch merged into it
		type(input, 'a'); // 6
		await tick();
		type(input, 'ab'); // 7
		await tick();
		type(input, 'a'); // 8
		await tick();
		instance.resolve(7);
		await tick();
		instance.resolve(6);
		await tick();
		assert.equal(input.value, 'a');
		instance.resolve(8);
		await tick();
		assert.equal(input.value, 'a');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>a</p>');

		// a clear is shown again after the next event, also when an older batch committed before
		type(input, 'ab'); // 9
		await tick();
		type(input, 'abc'); // 10
		await tick();
		instance.resolve(9);
		await tick();
		instance.resolve(10);
		await tick();
		assert.equal(input.value, 'abc');
		type(input, 'abcd'); // 11
		await tick();
		input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); // 12
		await tick();
		instance.resolve(12);
		await tick();
		instance.resolve(11);
		await tick();
		assert.equal(input.value, '');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p></p>');

		// a value rewritten in a separate batch (like `oninput` after a microtask) is not
		// overwritten by the batch of the input's own event
		type(input, 'b'); // 13
		await Promise.resolve();
		instance.shout(); // 14
		await tick();
		assert.equal(input.value, 'B');
		instance.resolve(13);
		await tick();
		assert.equal(input.value, 'B');
		instance.resolve(14);
		await tick();
		assert.equal(input.value, 'B');
		assert.htmlEqual(target.querySelector('p')?.outerHTML ?? '', '<p>B</p>');

		// a value rewritten by the binding keeps the caret where the user typed
		const upper = target.querySelectorAll('input')[1];
		upper.focus();
		type(upper, 'ac');
		await tick();
		upper.value = 'AbC';
		upper.setSelectionRange(2, 2);
		upper.dispatchEvent(new InputEvent('input', { bubbles: true }));
		await tick();
		await tick();
		assert.equal(upper.value, 'ABC');
		assert.deepEqual([upper.selectionStart, upper.selectionEnd], [2, 2]);

		// an event that changes nothing does not replace the latest batch
		const short = target.querySelectorAll('input')[2];
		short.focus();
		type(short, 'ab');
		await tick();
		type(short, 'abc');
		await tick();
		assert.equal(short.value, 'ab');
		instance.release();
		await tick();
		assert.equal(short.value, 'ab');
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span>ab</span>');

		type(short, 'a');
		await tick();
		type(short, 'a'); // changes nothing
		await tick();
		short.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		instance.release();
		await tick();
		assert.equal(short.value, '');
		assert.htmlEqual(target.querySelector('span')?.outerHTML ?? '', '<span></span>');

		// a value an `$effect` computes from an older batch does not overwrite newer typing
		const normal = target.querySelectorAll('input')[3];
		normal.focus();
		type(normal, 'a');
		await tick();
		type(normal, 'ab');
		await tick();
		instance.settle('a');
		await tick();
		await tick();
		assert.equal(normal.value, 'ab');
		instance.settle('A');
		await tick();
		await tick();
		assert.equal(normal.value, 'ab');

		// the getter reads state that another batch has not committed yet
		instance.finish('false');
		instance.finish('');
		await tick();
		const word = target.querySelectorAll('input')[4];
		instance.toggle();
		await tick();
		word.focus();
		type(word, 'a');
		await tick();
		assert.equal(word.value, 'A');
		instance.finish('a');
		await tick();
		await tick();
		assert.equal(word.value, 'A');
		instance.finish('true');
		await tick();
		await tick();
		assert.equal(word.value, 'A');

		// a batch that rendered while work inside a pending boundary is still in flight
		// can receive a clear later
		const panel = target.querySelectorAll('input')[5];
		panel.focus();
		type(panel, 'a');
		await tick();
		type(panel, 'ab');
		await tick();
		panel.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
		await tick();
		await tick();
		assert.equal(panel.value, '');
		word.focus();

		// the same in the other direction, where the batch's view differs from the typed text
		instance.toggle();
		await tick();
		type(word, 'b');
		await tick();
		assert.equal(word.value, 'b');
		instance.finish('b');
		await tick();
		await tick();
		assert.equal(word.value, 'b');
		instance.finish('false');
		await tick();
		await tick();
		assert.equal(word.value, 'b');
	}
});
