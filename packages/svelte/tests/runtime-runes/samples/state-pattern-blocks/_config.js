import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<output>1</output><output>2</output><output>3</output><output>4</output><output>5</output>
		<button>increment</button><output>6</output>
	`,

	test({ assert, target }) {
		const [button] = target.querySelectorAll('button');
		button.click();
		flushSync();
		assert.equal(target.querySelector('button + output')?.textContent, '7');
	}
});
