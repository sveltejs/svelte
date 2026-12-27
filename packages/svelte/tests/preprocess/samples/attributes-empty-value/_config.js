import * as assert from 'node:assert';
import { test } from '../../test';

export default test({
	preprocess: {
		script: ({ attributes }) => {
			assert.equal(attributes.lang, '');
		},
		style: ({ attributes }) => {
			assert.equal(attributes.lang, '');
		}
	}
});
