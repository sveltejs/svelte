import { assert, it } from 'vitest';
import { normalise_inspect_logs } from './helpers.js';

it('keeps the inspect frame name when the checkout path contains spaces', () => {
	const error = new Error();
	error.stack = 'Error\n    at async update (/work/svelte (local)/main.svelte:4:2)';

	assert.deepEqual(normalise_inspect_logs([error]), ['at async update']);
});
