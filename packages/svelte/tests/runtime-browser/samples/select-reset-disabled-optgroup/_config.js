import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [form] = target.querySelectorAll('form');
		const [select] = target.querySelectorAll('select');
		const [output] = target.querySelectorAll('output');

		async function reset() {
			select.value = 'Express';
			select.dispatchEvent(new Event('change'));
			flushSync();
			assert.equal(output.textContent, 'Express');

			form.reset();
			await Promise.resolve();
			flushSync();
		}

		await reset();
		assert.equal(output.textContent, 'Standard');
		assert.equal(select.value, 'Standard');

		select.disabled = true;
		await reset();
		assert.equal(output.textContent, 'Standard');
		assert.equal(select.value, 'Standard');

		select.disabled = false;
		select.size = 3;
		await reset();
		assert.equal(output.textContent, '');
		assert.equal(select.selectedIndex, -1);
	}
});
