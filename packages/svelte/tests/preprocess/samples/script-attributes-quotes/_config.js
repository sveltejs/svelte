import { test } from '../../test';

export default test({
	preprocess: {
		script({ content, attributes }) {
			delete attributes['data-remove'];
			return { code: content, attributes };
		}
	}
});
