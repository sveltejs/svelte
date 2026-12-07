import { test } from '../../test';

const content = `
	<p>raw bound</p>
	<p>raw proxy</p>
	<p>compiled bound</p>
	<p>compiled proxy</p>
	<p>property call</p>
	<p>property apply</p>
	<p>property bind</p>
`;

export default test({
	compileOptions: { dev: true },
	html: `<output>${content}</output>`,

	test({ assert, target }) {
		const [output] = target.querySelectorAll('output');
		assert.htmlEqual(output.innerHTML, content);
	}
});
