import { flushSync } from 'svelte';
import { ok, test } from '../../test';

export default test({
	test({ assert, target, raf }) {
		const [start_intro, start_outro] = target.querySelectorAll('button');

		start_intro.click();
		flushSync();
		raf.tick(0);
		const [intro] = target.querySelectorAll('p');
		ok(intro);
		assert.equal(intro.style.opacity, '1');

		raf.tick(50);
		assert.approximately(Number(intro.style.opacity), 0.5, 0.001);
		raf.tick(100);

		start_outro.click();
		flushSync();
		raf.tick(100);
		const [, outro] = target.querySelectorAll('p');
		ok(outro);
		assert.equal(outro.style.opacity, '0.6');

		raf.tick(150);
		assert.approximately(Number(outro.style.opacity), 0.75, 0.001);
		raf.tick(200);
		assert.equal(target.querySelectorAll('p').length, 1);
	}
});
