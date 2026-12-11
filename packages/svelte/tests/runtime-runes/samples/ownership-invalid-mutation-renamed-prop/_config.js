import { flushSync } from 'svelte';
import { test } from '../../test';

export default test({
	mode: ['client'],
	compileOptions: {
		dev: true
	},
	async test({ assert, target, warnings }) {
		// the binding warning fires on mount, using the prop name rather than the local name
		assert.deepEqual(warnings, [
			'Child.svelte passed property `settings` to GrandChild.svelte with `bind:`, but its parent component main.svelte did not declare `settings` as a binding. Consider creating a binding between main.svelte and Child.svelte (e.g. `bind:settings={...}` instead of `settings={...}`)'
		]);

		const [button] = target.querySelectorAll('button');

		flushSync(() => button.click());

		assert.deepEqual(warnings, [
			'Child.svelte passed property `settings` to GrandChild.svelte with `bind:`, but its parent component main.svelte did not declare `settings` as a binding. Consider creating a binding between main.svelte and Child.svelte (e.g. `bind:settings={...}` instead of `settings={...}`)',
			'Mutating unbound props (`user`, at Child.svelte:7:24) is strongly discouraged. Consider using `bind:user={...}` in main.svelte (or using a callback) instead'
		]);
	}
});
