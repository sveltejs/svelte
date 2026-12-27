import * as assert from 'node:assert';
import { test } from '../../test';

export default test({
	preprocess: {
		style: ({ content, attributes }) => {
			assert.equal(attributes.lang, 'scss');
			return {
				code: content,
				attributes: { ...attributes, 'data-q': 'a"b' }
			};
		}
	}
});
