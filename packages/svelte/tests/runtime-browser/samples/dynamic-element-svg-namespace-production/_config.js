import { test } from '../../assert';

/** @type {string[]} */
const warnings = [];
const warn = console.warn;

export default test({
	before_test() {
		console.warn = (message) => warnings.push(message);
	},

	test({ assert }) {
		try {
			assert.deepEqual(warnings, []);
		} finally {
			console.warn = warn;
		}
	}
});
