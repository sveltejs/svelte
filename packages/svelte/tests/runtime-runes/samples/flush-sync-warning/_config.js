import { test } from '../../test';

export default test({
	test({ assert, target, warnings }) {
		assert.deepEqual(warnings, [
			'Using `flushSync` inside component initialisation is strongly discouraged, and may be disallowed in a future Svelte version',
			'Using `flushSync` inside an effect is strongly discouraged, and may be disallowed in a future Svelte version',
			'Using `flushSync` inside a derived is strongly discouraged, and may be disallowed in a future Svelte version',
			'Using `flushSync` inside an effect is strongly discouraged, and may be disallowed in a future Svelte version',
			'Using `flushSync` inside an effect is strongly discouraged, and may be disallowed in a future Svelte version'
		]);

		warnings.length = 0;
		const [button] = target.querySelectorAll('button');
		button.click();
		assert.deepEqual(warnings, []);
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, '42');
	}
});
