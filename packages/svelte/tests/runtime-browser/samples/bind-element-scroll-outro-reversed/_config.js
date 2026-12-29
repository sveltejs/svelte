import { flushSync } from 'svelte';
import { test } from '../../assert';

export default test({
	async test({ assert, target }) {
		const [div] = target.querySelectorAll('div');
		const [toggle, write, clear] = target.querySelectorAll('button');
		const [output] = target.querySelectorAll('output');

		/** @param {number} y */
		async function scroll_while_leaving(y, during = () => {}) {
			flushSync(() => toggle.click());
			const scrolled = new Promise((fulfil) =>
				div.addEventListener('scroll', fulfil, { once: true })
			);
			div.scrollTop = y;
			await scrolled;
			flushSync(during);
			const leaving = output.textContent;
			flushSync(() => toggle.click());
			assert.equal(target.querySelector('div'), div);
			return leaving;
		}

		// The state catches up once the panel is back
		assert.equal(await scroll_while_leaving(40), '80');
		assert.equal(output.textContent, '40');
		assert.equal(div.scrollTop, 40);

		// A value written in the meantime wins
		assert.equal(await scroll_while_leaving(60, () => write.click()), '20');
		assert.equal(output.textContent, '20');
		assert.equal(div.scrollTop, 20);

		assert.equal(await scroll_while_leaving(70, () => clear.click()), '');
		assert.equal(output.textContent, '');
		assert.equal(div.scrollTop, 70);

		// Nothing was written this time
		assert.equal(await scroll_while_leaving(90), '');
		assert.equal(output.textContent, '90');
	}
});
