import { test } from '../../test';

// `++` and `--` keep a bigint and convert anything else to a number, as they do for a plain variable
const html = `
	<output>
		<p>bigint derived: 1n 1n 1n 1n 1n</p>
		<p>string derived: 5 7 7 5 5</p>
		<p>bigint prop: 1n 1n 1n 1n 1n</p>
		<p>bigint store: 1n 1n 1n 1n 1n</p>
		<p>string prop: 5 7 7 5 5</p>
		<p>string store: 5 7 7 5 5</p>
	</output>
`;

export default test({
	html,
	ssrHtml: html
});
