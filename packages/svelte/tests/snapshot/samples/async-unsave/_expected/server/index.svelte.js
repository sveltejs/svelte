import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/server';

export default function Async_unsave($$renderer) {
	var fn, obj;

	var $$promises = $$renderer.run([
		async () => fn = await Promise.resolve(() => Promise.resolve('hello')),
		() => obj = Promise.resolve({ b: 2 })
	]);

	$$renderer.push(`<p>`);
	$$renderer.async([$$promises[0]], ($$renderer) => $$renderer.push(async () => $.escape((await $.save(fn()))())));
	$$renderer.push(`</p> `);

	if (true) {
		$$renderer.push('<!--[0-->');

		let a;
		let b;
		let c;
		let d;
		let e;

		var promises = $$renderer.run([
			async () => a = (await $.save(1))() + 2,
			() => $$promises[1],
			async () => ({ b = 1 } = (await $.save(obj))()),
			async () => {
				c = await $.async_derived(async () => (await $.save(1))() + 2);
				d = (await $.save(3))();
			},
			async () => e = (await $.save(1))() + 2
		]);

		$$renderer.push(`<p>`);
		$$renderer.async([promises[0]], ($$renderer) => $$renderer.push(() => $.escape(a)));
		$$renderer.push(` `);
		$$renderer.async([promises[2]], ($$renderer) => $$renderer.push(() => $.escape(b)));
		$$renderer.push(` `);
		$$renderer.async([promises[3]], ($$renderer) => $$renderer.push(() => $.escape(c())));
		$$renderer.push(` `);
		$$renderer.async([promises[3]], ($$renderer) => $$renderer.push(() => $.escape(d)));
		$$renderer.push(` `);
		$$renderer.async([promises[4]], ($$renderer) => $$renderer.push(() => $.escape(e)));
		$$renderer.push(`</p>`);
	} else {
		$$renderer.push('<!--[-1-->');
	}

	$$renderer.push(`<!--]-->`);
}