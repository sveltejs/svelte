import { test } from '../../test';

export default test({
	preprocess: {
		script({ content, attributes }) {
			if (attributes.src) {
				return { code: content, attributes: { ...attributes, defer: true } };
			}
		}
	}
});
