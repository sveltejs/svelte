import { flushSync } from 'svelte';
import { test } from '../../test';

/** @type {Array<() => void>} */
const transforms = [];

export default test({
	/** @param {unknown} error */
	transformError(error) {
		const message = /** @type {Error} */ (error).message;

		// the parent boundary handles what the transform throws or rejects with
		if (message === 'throw') throw new Error('transform threw');
		if (message === 'reject') return Promise.reject(new Error('transform rejected'));
		if (message.startsWith('transform')) return error;

		return new Promise((fulfil) => {
			transforms.push(() => fulfil(new Error(`transformed: ${message}`)));
		});
	},

	async test({ assert, target }) {
		transforms.length = 0;

		const [hide_inner, hide_outer, hide_throws, hide_rejects, hide_both] =
			target.querySelectorAll('button');
		const [inner, outer, throws, rejects, both, errors] = target.querySelectorAll('output');

		async function settle() {
			for (let i = 0; i < 5; i++) await Promise.resolve();
			flushSync();
		}

		// the boundary leaves along with the branch, but only once it has handled the error
		flushSync(() => hide_inner.click());
		await settle();
		assert.htmlEqual(inner.innerHTML, '<div></div>');
		assert.htmlEqual(errors.innerHTML, '');

		transforms.shift()?.();
		await settle();
		assert.htmlEqual(inner.innerHTML, '');
		assert.htmlEqual(errors.innerHTML, 'transformed: out failed');

		flushSync(() => hide_outer.click());
		await settle();
		transforms.shift()?.();
		await settle();
		assert.htmlEqual(outer.innerHTML, '<p>transformed: out failed</p>');

		// the same when the error is passed on to a parent boundary inside the branch
		flushSync(() => hide_throws.click());
		await settle();
		assert.htmlEqual(throws.innerHTML, '');
		assert.htmlEqual(errors.innerHTML, 'transformed: out failed, transform threw');

		flushSync(() => hide_rejects.click());
		await settle();
		assert.htmlEqual(rejects.innerHTML, '');
		assert.htmlEqual(
			errors.innerHTML,
			'transformed: out failed, transform threw, transform rejected'
		);

		// once the first rejection makes the parent fail, the second one can't reach a boundary,
		// but the branch still leaves
		flushSync(() => hide_both.click());
		await settle();
		assert.htmlEqual(both.innerHTML, '');
	}
});
