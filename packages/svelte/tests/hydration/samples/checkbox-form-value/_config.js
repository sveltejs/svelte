import { test } from '../../test';

export default test({
	server_props: { value: 'server', other: 'server', type: 'hidden' },
	props: { value: null, other: undefined, type: 'checkbox' },

	test(assert, target) {
		const [form] = target.querySelectorAll('form');
		const data = new FormData(form);
		assert.deepEqual(data.getAll('field'), ['on', 'on']);
		assert.equal(data.get('choice'), 'on');
		assert.equal(data.get('default'), 'fallback');
		assert.equal(data.get('checked'), 'on');
		assert.equal(data.get('dynamic'), 'on');
	}
});
