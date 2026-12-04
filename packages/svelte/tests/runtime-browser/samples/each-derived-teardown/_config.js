import { test } from '../../assert';

const tick = () => new Promise((resolve) => setTimeout(resolve));

export default test({
	async test({ assert, target }) {
		const [other, hide, show] = target.querySelectorAll('button');
		const [ul] = target.querySelectorAll('ul');
		const [p] = target.querySelectorAll('p');

		// an update before the next step is needed for the bug to appear
		other.click();
		await tick();

		for (let i = 0; i < 3; i++) {
			hide.click();
			await tick();
			assert.htmlEqual(p.innerHTML, 'shown = b,c');
			assert.htmlEqual(ul.innerHTML, '<li>b</li><li>c</li>');

			show.click();
			await tick();
			assert.htmlEqual(p.innerHTML, 'shown = a,b,c');
			assert.htmlEqual(ul.innerHTML, '<li>a</li><li>b</li><li>c</li>');
		}
	}
});
