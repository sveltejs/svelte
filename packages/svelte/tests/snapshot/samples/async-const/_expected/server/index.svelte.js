import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/server';

export default function Async_const($$renderer) {
	if (true) {
		$$renderer.push('<!--[0-->');

		let a;
		var promises = $$renderer.run([async () => a = await 1]);
		let b;
		var promises_1 = $$renderer.run([() => promises[0], () => b = a + 1]);

		$$renderer.push(`<p>`);
		$$renderer.async([promises_1[1]], ($$renderer) => $$renderer.push(() => $.escape(b)));
		$$renderer.push(`</p>`);
	} else {
		$$renderer.push('<!--[-1-->');
	}

	$$renderer.push(`<!--]-->`);
}