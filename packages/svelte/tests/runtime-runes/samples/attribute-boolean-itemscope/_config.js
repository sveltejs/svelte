import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<button>toggle</button>
		<div itemscope=""></div>
		<div itemscope=""></div>
		<div itemscope=""></div>
		<div itemscope=""></div>
	`,

	test({ assert, target }) {
		const button = target.querySelector('button');

		button?.click();
		flushSync();

		assert.htmlEqual(
			target.innerHTML,
			`
				<button>toggle</button>
				<div></div>
				<div></div>
				<div></div>
				<div itemscope=""></div>
			`
		);

		button?.click();
		flushSync();

		assert.htmlEqual(
			target.innerHTML,
			`
				<button>toggle</button>
				<div itemscope=""></div>
				<div itemscope=""></div>
				<div itemscope=""></div>
				<div itemscope=""></div>
			`
		);
	}
});
