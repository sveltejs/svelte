import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	compileOptions: { cssHash: () => 'svelte-xyz' },
	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		const wrappers = output.querySelectorAll('svelte-css-wrapper');
		assert.equal(wrappers.length, 1);
		const [wrapper] = wrappers;
		assert.equal(wrapper.getAttribute('data-svelte-component'), 'svelte-xyz:Thing');
		assert.equal(wrapper.getAttribute('data-svelte-0'), 'big');
		assert.equal(wrapper.getAttribute('data-svelte-1'), 'true');
		assert.equal(/** @type {HTMLElement} */ (wrapper).style.getPropertyValue('--color'), 'red');
		assert.htmlEqual(wrapper.innerHTML, '<span>big</span><strong>true</strong>');
		const [g] = output.querySelectorAll('g');
		assert.equal(g.namespaceURI, 'http://www.w3.org/2000/svg');
		assert.equal(g.getAttribute('data-svelte-component'), 'svelte-xyz:Shape');
		assert.htmlEqual(g.innerHTML, '<circle r="5"></circle>');

		const [button] = target.querySelectorAll('button');
		button.click();
		flushSync();
		assert.equal(wrapper.getAttribute('data-svelte-0'), 'small');
		assert.equal(wrapper.hasAttribute('data-svelte-1'), false);
		assert.htmlEqual(wrapper.innerHTML, '<span>small</span><strong>false</strong>');
	}
});
