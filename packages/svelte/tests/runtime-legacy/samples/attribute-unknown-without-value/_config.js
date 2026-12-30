import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	html: `
		<div potato=""></div>
		<a href="report.txt" download=""></a>
		<div potato="" data-explicit="true"></div>
		<div potato="true"></div>
		<svg constructor=""></svg>
		<div open=""></div>
		<a disabled=""></a>
		<ul><li selected=""></li></ul>
		<svg open=""></svg>
		<math open=""></math>
		<details open=""><summary>details</summary></details>
		<button disabled="">button</button>
		<input readonly="">
		<a href="report.txt" download="">save</a>
		<button>toggle</button>
		<div readonly=""></div>
		<a disabled=""></a>
	`,
	test({ assert, target }) {
		const [details] = target.querySelectorAll('details');
		const [button, toggle] = target.querySelectorAll('button');
		assert.ok(details.open);
		assert.ok(button.disabled);

		const [input] = target.querySelectorAll('input');
		const [, link] = target.querySelectorAll('a[href]');
		assert.equal(link.getAttribute('download'), '');
		assert.ok(input.readOnly);
		flushSync(() => toggle.click());
		assert.equal(input.readOnly, false);
		assert.equal(button.disabled, false);
		assert.equal(link.getAttribute('download'), null);
		flushSync(() => toggle.click());
		assert.ok(input.readOnly);
		assert.ok(button.disabled);
		assert.equal(link.getAttribute('download'), '');
	}
});
