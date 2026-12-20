import { test } from '../../test';

export default test({
	compileOptions: {
		cssHash: () => 'svelte-xyz',
		experimental: { scopedComponentStyles: true }
	}
});
