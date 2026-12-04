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

		$$renderer.async([$$promises[0]], ($$renderer) => $$renderer.push(async () => {
			try {
				return $.escape((await $.save(fn()))());
			} finally {
				$.unsave();
			}
		}));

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
			let b;
			let c;
			let d;
			let e;
			let f;

			var promises = $$renderer.run([
				async () => {
					try {
						return a = (await $.save(1))() + 2;
					} finally {
						$.unsave();
					}
				},
				() => $$promises[1],
				async () => {
					try {
						return { b = 1 } = (await $.save(obj))();
					} finally {
						$.unsave();
					}
				},

				async () => c = await $.async_derived(async () => {
					try {
						return (await $.save(1))() + 2;
					} finally {
						$.unsave();
					}
				}),

				async () => {
					try {
						d = (await $.save($.async_derived(async () => {
							try {
								return (await $.save(1))() + 2;
							} finally {
								$.unsave();
							}
						})))();

						e = (await $.save(3))();
					} finally {
						$.unsave();
					}
				},

				async () => {
					try {
						return f = (await $.save(1))() + 2;
					} finally {
						$.unsave();
					}
				}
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