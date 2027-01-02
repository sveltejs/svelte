import { tick } from 'svelte';
import { assert_ok, test } from '../../assert';

let hydrated = false;

/** @param {string} id */
function get_select(id) {
	const select = document.querySelector(`#${id}`);
	assert_ok(select instanceof HTMLSelectElement);
	return select;
}

export default test({
	before_test() {
		if (!document.querySelector('#multiple')) return;
		hydrated = true;

		get_select('multiple').options[0].selected = false;
		get_select('multiple').options[1].selected = true;
		get_select('counted').value = 'b';
		get_select('options').value = 'b';
		get_select('superseded').value = 'b';
		get_select('updated').value = 'b';
		get_select('text').value = 'All';
		// like a ctrl-click, this only touches the one option
		get_select('added').options[2].selected = true;
	},

	async test({ assert, target }) {
		await tick();
		await Promise.resolve();

		assert.deepEqual(
			JSON.parse(/** @type {string} */ (target.querySelector('output')?.textContent)),
			hydrated
				? {
						multiple: ['b'],
						counted: ['b', 1],
						options: ['b', ['b']],
						superseded: ['a', []],
						updated: ['c', []],
						text: 'All',
						added: ['a', 'b', 'c']
					}
				: {
						multiple: ['a'],
						counted: ['a', 0],
						options: ['a', []],
						superseded: ['a', []],
						updated: ['c', []],
						text: 1,
						added: ['a', 'b']
					}
		);

		assert.equal(get_select('options').value, hydrated ? 'b' : 'a');
		assert.equal(get_select('superseded').value, 'c');
		assert.equal(get_select('updated').value, 'c');
		assert.deepEqual(
			Array.from(get_select('added').selectedOptions, (option) => option.value),
			hydrated ? ['a', 'b', 'c'] : ['a', 'b']
		);
	}
});
