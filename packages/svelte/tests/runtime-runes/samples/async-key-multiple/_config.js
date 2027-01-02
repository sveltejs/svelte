import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [first, last, same, reset, one, two] = target.querySelectorAll('button');
		assert.equal(target.querySelector('output'), null);
		one.click();
		await tick();
		let output = target.querySelector('output');
		assert.ok(output);

		first.click();
		await tick();
		assert.notEqual(target.querySelector('output'), output);
		output = target.querySelector('output');

		same.click();
		await tick();
		assert.equal(target.querySelector('output'), output);
		last.click();
		await tick();
		assert.notEqual(target.querySelector('output'), output);
		output = target.querySelector('output');

		reset.click();
		await tick();
		assert.equal(target.querySelector('output'), output);
		one.click();
		await tick();
		assert.equal(target.querySelector('output'), output);

		reset.click();
		await tick();
		two.click();
		await tick();
		assert.notEqual(target.querySelector('output'), output);
	}
});
