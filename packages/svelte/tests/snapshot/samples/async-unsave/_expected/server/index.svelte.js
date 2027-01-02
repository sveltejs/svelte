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
			try {
				const [$$0, $$1] = (await $.save(Promise.all([
					(async () => {
						try {
							return (await $.save(obj))().b;
						} finally {
							$.unsave();
						}
					})(),
					3
				])))();

				$$renderer.push(`<div${$.attr_style('', { color: `${$.stringify($$0)} ${$.stringify($$1)}` })}></div>`);
			} finally {
				$.unsave();
			}
		});

		$$renderer.push(` `);

		if (true) {
			$$renderer.push('<!--[0-->');

			let a;
			var promises = $$renderer.run([async () => a = await 1 + 2]);
			let b;

			var promises_1 = $$renderer.run([
				() => $$promises[1],
				async () => {
					try {
						return { b = 1 } = (await $.save(obj))();
					} finally {
						$.unsave();
					}
				}
			]);

			let c;

			var promises_2 = $$renderer.run([
				async () => c = await $.async_derived(async () => await 1 + 2)
			]);

			let d;
			let e;

			var promises_3 = $$renderer.run([
				async () => {
					try {
						d = (await $.save($.async_derived(async () => await 1 + 2)))();
						e = (await $.save(3))();
					} finally {
						$.unsave();
					}
				}
			]);

			let f;
			var promises_4 = $$renderer.run([async () => f = await 1 + 2]);

			$$renderer.push(`<p>`);
			$$renderer.async([promises[0]], ($$renderer) => $$renderer.push(() => $.escape(a)));
			$$renderer.push(` `);
			$$renderer.async([promises_1[1]], ($$renderer) => $$renderer.push(() => $.escape(b)));
			$$renderer.push(` `);
			$$renderer.async([promises_2[0]], ($$renderer) => $$renderer.push(() => $.escape(c())));
			$$renderer.push(` `);
			$$renderer.async([promises_3[0]], ($$renderer) => $$renderer.push(() => $.escape(d())));
			$$renderer.push(` `);
			$$renderer.async([promises_3[0]], ($$renderer) => $$renderer.push(() => $.escape(e)));
			$$renderer.push(` `);
			$$renderer.async([promises_4[0]], ($$renderer) => $$renderer.push(() => $.escape(f)));
			$$renderer.push(`</p>`);
		} else {
			$$renderer.push('<!--[-1-->');
		}

		$$renderer.push(`<!--]-->`);
	});
}