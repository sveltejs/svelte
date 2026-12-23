import { settled } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],

	async test({ assert, target, hydrate }) {
		const [direct, spread, with_default] = target.querySelectorAll('input');
		const [button] = target.querySelectorAll('button');

		direct.value = 'direct';
		spread.value = 'spread';
		with_default.value = 'with default';

		hydrate();
		await settled();

		assert.equal(direct.value, 'direct');
		assert.equal(spread.value, 'spread');
		assert.equal(with_default.value, 'with default');

		button.click();
		await settled();

		assert.equal(direct.value, 'updated');
		assert.equal(spread.value, 'updated');
		assert.equal(with_default.value, 'updated');
	}
});
