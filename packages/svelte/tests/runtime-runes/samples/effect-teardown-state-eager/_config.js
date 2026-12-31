import { test } from '../../test';
import { flushSync } from 'svelte';

export default test({
	test({ assert, target, logs }) {
		const [button] = target.querySelectorAll('button');

		assert.deepEqual(logs, ['value in effect: 0']);

		flushSync(() => button.click());

		assert.deepEqual(logs, [
			'value in effect: 0',
			'value in teardown: 0',
			'latest value: 1',
			'latest derived: 2',
			{
				keys: ['a'],
				eager_keys: ['b'],
				eager_own_keys: ['b'],
				eager_entries: [['b', 1]],
				eager_spread: { b: 1 },
				eager_json: '{"b":1}',
				keys_after: ['a']
			},
			'value in effect: 1'
		]);

		logs.length = 0;
		flushSync(() => button.click());

		assert.deepEqual(logs, [
			'value in teardown: 1',
			'latest value: 2',
			'latest derived: 4',
			{
				keys: ['b'],
				eager_keys: ['a'],
				eager_own_keys: ['a'],
				eager_entries: [['a', 2]],
				eager_spread: { a: 2 },
				eager_json: '{"a":2}',
				keys_after: ['b']
			},
			'value in effect: 2'
		]);
	}
});
