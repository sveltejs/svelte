import { test, ok } from '../../assert';

const tick = () => new Promise((r) => setTimeout(r, 50));

export default test({
	async test({ assert, target }) {
		await tick();
		const [clear, replace] = target.querySelectorAll('button');
		const [cleared, replaced] = target.querySelectorAll('p');
		ok(cleared);
		ok(replaced);

		// Both `beforetoggle` listeners cancel the opening and drop the record behind the binding
		clear.click();
		await tick();
		assert.equal(cleared.textContent, 'null');
		assert.equal(target.querySelector('#clear'), null);

		replace.click();
		await tick();
		assert.equal(replaced.textContent, '{"id":2,"open":true}', 'the new record is not written to');
		assert.equal(target.querySelector('#replace')?.open, true);
	}
});
