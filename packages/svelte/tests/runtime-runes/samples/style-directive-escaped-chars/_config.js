import { test } from '../../test';

export default test({
	html: `<p style="--escaped-quote: 'a\\'b; color: green'; --escaped-backslash: 'a\\\\'; content: 'c\\'d; color: green'; color: red;"></p>`
});
