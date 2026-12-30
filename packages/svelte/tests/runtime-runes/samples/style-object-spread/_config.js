import { test } from '../../test';

export default test({
	mode: ['client', 'hydrate', 'server'],

	ssrHtml: `
		<div id="spread-object" style="color: red;">a</div>
		<div id="spread-empty" style="">b</div>
		<div id="spread-array" style="color: green; margin: 2px">c</div>
		<input id="deopt" style="color: blue;" value="foo">
	`,

	test({ assert, target }) {
		const object = /** @type {HTMLElement} */ (target.querySelector('#spread-object'));
		const empty = /** @type {HTMLElement} */ (target.querySelector('#spread-empty'));
		const array = /** @type {HTMLElement} */ (target.querySelector('#spread-array'));
		const deopt = /** @type {HTMLInputElement} */ (target.querySelector('#deopt'));

		assert.equal(object.style.color, 'red');
		assert.equal(empty.getAttribute('style'), '');
		assert.equal(array.style.color, 'green');
		assert.equal(array.style.margin, '2px');
		assert.equal(deopt.style.color, 'blue');
	}
});
