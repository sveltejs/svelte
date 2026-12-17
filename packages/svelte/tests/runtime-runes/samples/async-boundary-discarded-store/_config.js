import { create_deferred } from '../../../helpers';
import { test } from '../../test';

const ready = create_deferred();
let active = 0;

export default test({
	mode: ['async-server'],
	props: {
		ready: ready.promise,
		store: {
			/** @param {(value: string) => void} run */
			subscribe(run) {
				active++;
				run('value');
				return () => active--;
			}
		}
	},
	transformError: () => 'error',
	ssrHtml: 'failed',
	async test_ssr({ assert }) {
		ready.resolve(true);
		await new Promise((resolve) => setTimeout(resolve, 0));
		assert.equal(active, 0);
	}
});
