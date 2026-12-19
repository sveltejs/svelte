import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `<button>132</button><button>133</button><p>Loading...</p>`,

	async test({ assert, target }) {
		await Promise.resolve();
		flushSync();

		assert.htmlEqual(target.innerHTML, `<button>132</button><button>133</button><p>item-133</p>`);

		const [btn132, btn133] = target.querySelectorAll('button');
		btn132?.click();
		flushSync();
		assert.htmlEqual(target.innerHTML, `<button>132</button><button>133</button><p>Loading...</p>`);

		await Promise.resolve();
		flushSync();
		assert.htmlEqual(target.innerHTML, `<button>132</button><button>133</button><p>item-132</p>`);

		btn133?.click();
		flushSync();
		assert.htmlEqual(target.innerHTML, `<button>132</button><button>133</button><p>item-133</p>`);
	}
});
