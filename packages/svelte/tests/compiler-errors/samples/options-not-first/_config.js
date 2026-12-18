import { test } from '../../test';

export default test({
	error: {
		code: 'svelte_options_invalid_placement',
		message: '`<svelte:options>` must be the first thing in a component',
		position: [10, 10]
	}
});
