import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],

	compileOptions: {
		dev: true
	},

	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, '<button>1</button>');

		const button = /** @type {HTMLButtonElement} */ (target.querySelector('button'));

		button.click();
		await tick();
		assert.htmlEqual(target.innerHTML, '<button>2</button>');

		button.click();
		await tick();
		assert.htmlEqual(target.innerHTML, '<button>3</button>');
	}
});
