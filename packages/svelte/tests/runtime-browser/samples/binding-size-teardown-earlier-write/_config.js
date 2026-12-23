import { test } from '../../assert';
import { log } from './log.js';

export default test({
	// the teardown must see the size that caused it to run
	async test({ assert }) {
		assert.deepEqual(log, [250]);
	}
});
