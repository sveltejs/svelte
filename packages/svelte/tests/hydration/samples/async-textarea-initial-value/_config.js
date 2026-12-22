import { assert } from 'vitest';
import { create_deferred } from '../../../helpers.js';
import { test } from '../../test';

const text = create_deferred();

export default test({
	compileOptions: { experimental: { async: true } },
	server_props: { text: 'hello' },
	props: { text: text.promise },
	snapshot(target) {
		const areas = [...target.querySelectorAll('textarea')];
		assert.deepEqual(
			areas.map((area) => area.value),
			['hello', 'hello', 'hello']
		);
		return areas;
	},
	async test(assert, target) {
		text.resolve('hello');
		await new Promise((resolve) => setTimeout(resolve, 0));
		const areas = [...target.querySelectorAll('textarea')];
		assert.deepEqual(
			areas.map((area) => area.value),
			['hello', 'hello', 'hello']
		);
		assert.deepEqual(
			areas.map((area) => area.defaultValue),
			['hello', 'hello', '']
		);
	}
});
