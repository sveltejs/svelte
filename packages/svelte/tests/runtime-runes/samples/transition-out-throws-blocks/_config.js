import { flushSync, tick } from 'svelte';
import { test } from '../../test';

export default test({
	async test({ assert, target }) {
		const [key, swap, fallback, snippet, component, multi] = target.querySelectorAll('button');

		await tick();
		assert.htmlEqual(
			target.innerHTML,
			`
				<button>key</button>
				<button>await</button>
				<button>fallback</button>
				<button>snippet</button>
				<button>component</button>
				<button>multi</button>
				<p>key 1</p>
				<p>await a</p>
				<p>empty</p>
				<p>snippet</p>
				<p>component</p>
				<p>multi a</p>
				<p>multi b</p>
			`
		);

		assert.throws(() => {
			flushSync(() => key.click());
		}, /out failed/);
		assert.equal(target.querySelector('p')?.textContent, 'key 2');

		assert.throws(() => {
			flushSync(() => swap.click());
		}, /out failed/);
		await tick();
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'await b'),
			true
		);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'await a'),
			false
		);

		assert.throws(() => {
			flushSync(() => fallback.click());
		}, /out failed/);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === '1'),
			true
		);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'empty'),
			false
		);

		assert.throws(() => {
			flushSync(() => snippet.click());
		}, /out failed/);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'snippet'),
			false
		);

		assert.throws(() => {
			flushSync(() => component.click());
		}, /out failed/);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'component'),
			false
		);

		assert.throws(() => {
			flushSync(() => multi.click());
		}, /out failed/);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'multi a'),
			false
		);
		assert.equal(
			[...target.querySelectorAll('p')].some((p) => p.textContent === 'multi b'),
			false
		);
	}
});
