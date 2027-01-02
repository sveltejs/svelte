import { tick } from 'svelte';
import { test } from '../../test';

export default test({
	get props() {
		let resolved = false;
		return {
			async one() {
				await Promise.resolve();
				resolved = true;
				return 1;
			},
			two() {
				return resolved ? 'sequential' : 'parallel';
			}
		};
	},
	ssrHtml: '<p>1</p> <output>parallel</output>',
	async test({ assert, target }) {
		await tick();
		assert.htmlEqual(target.innerHTML, '<p>1</p> <output>parallel</output>');
	}
});
