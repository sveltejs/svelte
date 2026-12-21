import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	async test({ assert, target, logs }) {
		const [show, commit] = target.querySelectorAll('button');
		show.click();
		await tick();
		assert.deepEqual(logs, []);

		commit.click();
		await tick();
		assert.htmlEqual(target.innerHTML, '<button>show</button><button>commit</button> failed: boom');
	}
});
