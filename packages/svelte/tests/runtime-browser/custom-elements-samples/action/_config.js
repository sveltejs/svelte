import { test } from '../../assert';
const tick = () => Promise.resolve();

export default test({
	warnings: [
		{
			code: 'action_deprecated',
			message:
				'Actions (`use:`) are deprecated. Use attachments (`{@attach ...}`) instead\nhttps://svelte.dev/e/action_deprecated',
			start: { line: 20, column: 5, character: 288 },
			end: { line: 20, column: 22, character: 305 }
		}
	],
	async test({ assert, target }) {
		target.innerHTML = '<custom-element name="foo"></custom-element>';
		await tick();
		await tick();
		/** @type {any} */
		const el = target.querySelector('custom-element');
		const events = el.events; // need to get the array reference, else it's gone when destroyed
		assert.deepEqual(events, ['foo']);

		el.name = 'bar';
		await tick();
		await tick();
		assert.deepEqual(events, ['foo', 'bar']);

		target.innerHTML = '';
		await tick();
		assert.deepEqual(events, ['foo', 'bar', 'destroy']);
	}
});
