import { tick } from 'svelte';
import { assert_ok, test } from '../../assert';

let hydrated = false;

const props = { client: 'a' };

/** @param {string} id */
function get_select(id) {
	const select = document.querySelector(`#${id}`);
	assert_ok(select instanceof HTMLSelectElement);
	return select;
}

export default test({
	props,

	before_test() {
		// the client starts out with a different value than the server rendered
		props.client = 'b';

		if (!document.querySelector('#action')) return;
		hydrated = true;

		get_select('action').value = 'b';
		get_select('selected').value = 'a';
		get_select('agreed').value = 'b';
		get_select('input').value = 'b';
	},

	async test({ assert, target }) {
		await tick();

		const state = () =>
			JSON.parse(/** @type {string} */ (target.querySelector('output')?.textContent));

		/** @param {string} id */
		const click = async (id) => {
			/** @type {HTMLButtonElement} */ (target.querySelector(id)).click();
			await tick();
			await Promise.resolve();
		};

		assert.deepEqual(state(), {
			action: hydrated ? 'b' : 'a',
			bound: hydrated ? 'a' : 'c',
			agreed: 'b',
			input: hydrated ? 'b' : 'a',
			events: hydrated ? ['input', 'change'] : []
		});
		assert.equal(get_select('action').value, hydrated ? 'b' : 'a');
		assert.equal(get_select('selected').value, hydrated ? 'a' : 'c');
		assert.equal(get_select('agreed').value, 'b');
		assert.equal(get_select('input').value, hydrated ? 'b' : 'a');

		// the selection follows its option, and can be cleared
		await click('#reorder');
		assert.equal(get_select('agreed').value, 'b');
		await click('#clear');
		assert.equal(state().agreed, 'undefined');
		assert.equal(get_select('agreed').selectedIndex, -1);
	}
});
