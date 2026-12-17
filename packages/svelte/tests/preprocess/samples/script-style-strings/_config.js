import { test } from '../../test';

export default test({
	preprocess: {
		script: ({ content }) => ({ code: content, attributes: { lang: 'ts' } }),
		style: ({ content }) => ({ code: content, attributes: { lang: 'scss' } })
	}
});
