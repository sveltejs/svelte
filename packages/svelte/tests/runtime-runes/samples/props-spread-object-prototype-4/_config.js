import { test } from '../../test';

export default test({
	// forwarding the prop should not get exponentially slower with each level
	html: `<p>42</p><p>ok</p>`
});
