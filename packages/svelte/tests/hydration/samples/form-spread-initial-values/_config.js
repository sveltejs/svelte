import { assert } from 'vitest';
import { test } from '../../test';

let before = true;

export default test({
	snapshot(target) {
		const [form] = target.querySelectorAll('form');
		const [input, box, checked, value, regular, dynamic] = form.querySelectorAll('input');
		const areas = [...form.querySelectorAll('textarea')];
		const [note, bare] = areas;
		assert.equal(input.value, before ? 'hello' : 'edited');
		assert.equal(box.checked, before);
		assert.equal(checked.checked, false);
		assert.equal(value.value, 'current');
		assert.equal(regular.value, 'last');
		assert.equal(dynamic.value, 'last');
		assert.equal(bare.getAttribute('data-flag'), '');
		assert.equal(target.querySelector('[defaultvalue], [defaultchecked]'), null);
		assert.deepEqual(
			areas.map((area) => area.value),
			[
				'Hello World',
				...Array(5).fill('hello'),
				'bound',
				before ? 'bound' : 'edited',
				'current',
				'current'
			]
		);
		if (before) {
			before = false;
			input.value = 'edited';
			box.checked = false;
			areas[7].value = 'edited';
			note.focus();
			note.setSelectionRange(2, 6);
		}
		return { input, box, note };
	},
	test(assert, target, { input, box, note }) {
		assert.equal(input.value, 'edited');
		assert.equal(box.checked, false);
		assert.equal(note.selectionStart, 2);
		assert.equal(note.selectionEnd, 6);
		assert.equal(target.querySelector('output')?.textContent, 'bound edited');
		const [form] = target.querySelectorAll('form');
		form.reset();
		assert.deepEqual(
			[...form.querySelectorAll('textarea')].map((area) => area.value),
			['Hello World', ...Array(5).fill('hello'), '', '', 'reset', 'reset']
		);
	}
});
