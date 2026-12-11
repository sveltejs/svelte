import { flushSync } from 'svelte';
import { HMR } from '../../../../src/constants.js';
import { cleanup_styles } from '../../../../src/internal/client/dev/css.js';
import { test } from '../../test-dom.test';
import { events } from './_renderer';

export default test({
	compileOptions: { dev: true, hmr: true },
	async test({ assert }) {
		const child = './_output/client/Child.svelte.js';
		const { default: Child } = await import(/* @vite-ignore */ child);
		const { default: Next } = await import(/* @vite-ignore */ `${child}?next`);

		assert.equal(events.length, 1);
		const hash = events[0].slice('inject:'.length);
		assert.match(hash, /^svelte-[a-z0-9]+$/);

		// Simulate HMR accept: remove old styles via cleanup callback, then update component
		cleanup_styles(hash);
		flushSync(() => Child[HMR].update(Next));

		assert.deepEqual(events, [`inject:${hash}`, `remove:${hash}`, `inject:${hash}`]);
		events.length = 0;
	}
});
