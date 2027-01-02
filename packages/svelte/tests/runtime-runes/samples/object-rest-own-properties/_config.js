import { test } from '../../test';

export default test({
	html: `
		<p>{"size":12,"__proto__":"own"}</p>
		<p>{"size":12,"__proto__":"own"}</p>
		<p>{"size":12,"__proto__":"own"}</p>
		<p>{"size":12}</p>
		<p>{"size":12,"__proto__":"own"}</p>
		<p>{"size":12,"__proto__":"own"}</p>
	`
});
