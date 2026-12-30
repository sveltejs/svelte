import { test } from '../../assert';

export default test({
	mode: ['client'],
	async test({ assert, target }) {
		// This relies on the native event, as microtasks
		// are not flushed between the listeners of a synthetic one
		target.querySelector('button')?.click();
		await new Promise((r) => setTimeout(r, 100));

		assert.equal(target.querySelector('audio'), null);
		assert.htmlEqual(target.querySelector('p')?.innerHTML ?? '', 'true true');
	}
});
