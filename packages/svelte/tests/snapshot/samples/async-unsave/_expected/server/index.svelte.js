import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/server';

export default function Async_unsave($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var fn, obj;

		var $$promises = $$renderer.run([
			async () => fn = await Promise.resolve(() => Promise.resolve('hello')),
			() => obj = Promise.resolve({ b: 2 })
		]);

		$$renderer.push(`<p>`);
		$$renderer.async([$$promises[0]], ($$renderer) => $$renderer.push(async () => $.escape(await fn())));
		$$renderer.push(`</p> `);

		$$renderer.async([$$promises[1]], async ($$renderer) => {
			const [$$0, $$1] = (await $.save(Promise.all([(async () => (await $.save(obj))().b)(), 3])))();

			$$renderer.push(`<div${$.attr_style('', { color: `${$.stringify($$0)} ${$.stringify($$1)}` })}></div>`);
		});

		$$renderer.push(` `);

		if (true) {
			$$renderer.push('<!--[0-->');

			let a;
			let b;
			let c;
			let d;
			let e;
			let f;

			var promises = $$renderer.run([
				async () => a = (await $.save(1))() + 2,
				() => $$promises[1],
				async () => ({ b = 1 } = (await $.save(obj))()),
				async () => c = await $.async_derived(async () => (await $.save(1))() + 2),
				async () => {
					d = (await $.save($.async_derived(async () => (await $.save(1))() + 2)))();
					e = (await $.save(3))();
				},
				async () => f = (await $.save(1))() + 2
			]);

			$$renderer.push(`<p>`);
			$$renderer.async([promises[0]], ($$renderer) => $$renderer.push(() => $.escape(a)));
			$$renderer.push(` `);
			$$renderer.async([promises[2]], ($$renderer) => $$renderer.push(() => $.escape(b)));
			$$renderer.push(` `);
			$$renderer.async([promises[3]], ($$renderer) => $$renderer.push(() => $.escape(c())));
			$$renderer.push(` `);
			$$renderer.async([promises[4]], ($$renderer) => $$renderer.push(() => $.escape(d())));
			$$renderer.push(` `);
			$$renderer.async([promises[4]], ($$renderer) => $$renderer.push(() => $.escape(e)));
			$$renderer.push(` `);
			$$renderer.async([promises[5]], ($$renderer) => $$renderer.push(() => $.escape(f)));
			$$renderer.push(`</p>`);
		} else {
			$$renderer.push('<!--[-1-->');
		}

		$$renderer.push(`<!--]-->`);
	});
}