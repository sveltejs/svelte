import { flushSync } from 'svelte';
import { HMR } from 'svelte/internal/client';
import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true,
		hmr: true,
		compatibility: {
			componentApi: 4
		}
	},

	async test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const [mount_btn, update_btn, destroy_btn] = target.querySelectorAll('button');

		flushSync(() => mount_btn.click());
		assert.htmlEqual(
			output.innerHTML,
			`<div><button class="ping">ping:1:init</button></div><p>events:|read:1</p>`
		);

		const [ping_btn] = output.querySelectorAll('button');
		flushSync(() => ping_btn.click());
		assert.htmlEqual(
			output.innerHTML,
			`<div><button class="ping">ping:1:init</button></div><p>events:1|read:1</p>`
		);

		flushSync(() => update_btn.click());
		assert.htmlEqual(
			output.innerHTML,
			`<div><button class="ping">ping:2:v2</button></div><p>events:1|read:2</p>`
		);

		// Simulate an HMR update of Child and verify no duplicate mount,
		// and that $on, $set (including rest props), exports, and $destroy continue to work.
		const hidden = './_output/client/Child' + '.svelte.js';
		const mod = await import(/* vite-ignore */ hidden);
		const hmr_data = mod.default[HMR];
		let updated_renders = 0;
		const fake_incoming = {
			[HMR]: {
				fn: /** @param {any} args */ (...args) => {
					updated_renders++;
					return hmr_data.fn(...args);
				},
				current: null
			}
		};
		flushSync(() => hmr_data.update(fake_incoming));
		assert.equal(updated_renders, 1);
		assert.htmlEqual(
			output.innerHTML,
			`<div><button class="ping">ping:2:v2</button></div><p>events:1|read:2</p>`
		);

		const [ping_btn_after_hmr] = output.querySelectorAll('button');
		flushSync(() => ping_btn_after_hmr.click());
		assert.htmlEqual(
			output.innerHTML,
			`<div><button class="ping">ping:2:v2</button></div><p>events:1,2|read:2</p>`
		);

		flushSync(() => update_btn.click());
		assert.htmlEqual(
			output.innerHTML,
			`<div><button class="ping">ping:3:v3</button></div><p>events:1,2|read:3</p>`
		);

		flushSync(() => destroy_btn.click());
		assert.htmlEqual(output.innerHTML, `<div></div><p>events:1,2|read:3</p>`);

		// Instantiating with `new Child(...)` after HMR uses the updated component
		flushSync(() => mount_btn.click());
		assert.equal(updated_renders, 2);
		assert.htmlEqual(
			output.innerHTML,
			`<div><button class="ping">ping:1:init</button></div><p>events:1,2|read:1</p>`
		);

		flushSync(() => destroy_btn.click());
		assert.htmlEqual(output.innerHTML, `<div></div><p>events:1,2|read:1</p>`);
	}
});
