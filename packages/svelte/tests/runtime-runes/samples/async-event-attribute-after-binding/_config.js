import { tick } from 'svelte';
import { create_deferred } from '../../../helpers';
import { test } from '../../test';

let initial = create_deferred();

export default test({
	mode: ['client', 'hydrate'],
	server_props: { initial: false },
	get props() {
		initial = create_deferred();
		return { initial: initial.promise };
	},

	async test({ assert, target, logs, variant }) {
		if (variant === 'hydrate') {
			// The handler is already listening even though bind:open is blocked
			const [details] = target.querySelectorAll('details');
			details.dispatchEvent(new Event('toggle'));
			assert.deepEqual(logs, ['pending']);
			logs.length = 0;
		}

		initial.resolve(false);
		await tick();

		const [details] = target.querySelectorAll('details');
		details.open = true;
		details.dispatchEvent(new Event('toggle'));
		assert.deepEqual(logs, [true]);
	}
});
