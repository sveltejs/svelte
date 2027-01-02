import { test } from '../../assert';

export default test({
	test({ assert, target }) {
		for (const dialog of target.querySelectorAll('dialog')) {
			const [input] = dialog.querySelectorAll('input');
			dialog.showModal();
			assert.equal(document.activeElement, input);
			assert.equal(input.autofocus, true);
			dialog.close();
		}
	}
});
