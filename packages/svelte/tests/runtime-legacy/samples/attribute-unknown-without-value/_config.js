import { test } from '../../test';

export default test({
	html: `
		<div potato=""></div>
		<a href="report.txt" download=""></a>
		<div potato="" data-explicit="true"></div>
		<div potato="true"></div>
		<svg constructor=""></svg>
	`
});
