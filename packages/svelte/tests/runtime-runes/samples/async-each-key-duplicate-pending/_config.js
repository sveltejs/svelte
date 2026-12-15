import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],

	async test({ assert, target }) {
		await tick();
		const [add] = target.querySelectorAll('button');
		assert.htmlEqual(target.innerHTML, '<button>add</button><p>1</p><span>1</span>');

		assert.throws(() => flushSync(() => add.click()), /each_key_duplicate/);

		// The pending length update should commit without retrying the failed each block.
		await tick();
		assert.htmlEqual(target.innerHTML, '<button>add</button><p>2</p><span>1</span>');
	}
});
