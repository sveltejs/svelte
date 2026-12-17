import { test } from '../../test';

export default test({
	preprocess: [
		{ style: ({ content }) => ({ code: content, attributes: {} }) },
		{ style: ({ content }) => ({ code: 'p { color: red; }' + content }) }
	]
});
