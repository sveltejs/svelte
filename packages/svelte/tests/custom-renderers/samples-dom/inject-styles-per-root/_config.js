import { flushSync } from 'svelte';
import { test } from '../../test-dom.test';
import { injected } from './_renderer';

export default test({
	target: 'dom',
	test({ assert, target }) {
		flushSync();
		assert.equal(injected.length, 2);
		assert.equal(injected[0].hash, injected[1].hash);
		assert.include(injected[0].code, 'color:purple');
		// each crossing has its own root container, and no <style> leaked into document.head
		assert.notEqual(injected[0].root, injected[1].root);
		assert.equal(injected[0].root, target.querySelector('#a custom-root')?.__custom);
		assert.equal(injected[1].root, target.querySelector('#b custom-root')?.__custom);
		assert.isNull(document.head.querySelector('#' + injected[0].hash));
		injected.length = 0;
	}
});
