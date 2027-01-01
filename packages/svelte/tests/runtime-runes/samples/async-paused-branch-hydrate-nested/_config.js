import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['hydrate'],
	server_props: { browser: false },
	props: { browser: true },
	async test({ assert, target, raf, hydrate }) {
		hydrate();
		await tick();

		const [close, resolve1, reopen, resolve2] = target.querySelectorAll('button');

		close.click();
		await tick();
		raf.tick(100);

		resolve1.click();
		await tick();

		reopen.click();
		await tick();

		resolve2.click();
		await tick();
		await tick();

		assert.htmlEqual(target.querySelector('div.out')?.innerHTML ?? '', '<p>client</p>');
	}
});
