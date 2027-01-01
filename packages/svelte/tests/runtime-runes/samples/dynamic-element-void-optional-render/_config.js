import { test } from '../../test';

export default test({
	compileOptions: {
		dev: true
	},
	html: '<input> <br>',
	warnings: ['`<svelte:element this="br">` is a void element — it cannot have content']
});
