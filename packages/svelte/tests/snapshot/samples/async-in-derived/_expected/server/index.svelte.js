import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/server';

export default function Async_in_derived($$renderer, $$props) {
	$$renderer.component(($$renderer) => {
		var yes1, yes2, no1, no2;

		var $$promises = $$renderer.run([
			async () => yes1 = await $.async_derived(() => 1),
			async () => yes2 = await $.async_derived(async () => {
				try {
					return foo((await $.save(1))());
				} finally {
					$.unsave();
				}
			}),

			() => {
				no1 = $.derived(async () => {
					return await 1;
				});

				no2 = $.derived(() => async () => {
					return await 1;
				});
			}
		]);

		if (true) {
			$$renderer.push('<!--[0-->');

			let yes1;
			let yes2;
			let no1;
			let no2;

			var promises = $$renderer.run_block([
				async () => yes1 = await 1,
				async () => {
					try {
						return yes2 = foo((await $.save(1))());
					} finally {
						$.unsave();
					}
				},

				() => no1 = (async () => {
					return await 1;
				})(),

				() => no2 = (async () => {
					return await 1;
				})()
			]);
		} else {
			$$renderer.push('<!--[-1-->');
		}

		$$renderer.push(`<!--]--> `);

		if (true) {
			$$renderer.push('<!--[0-->');

			let x;
			var promises_1 = $$renderer.run_block([() => $$promises[2], () => x = no2()]);
		} else {
			$$renderer.push('<!--[-1-->');
		}

		$$renderer.push(`<!--]-->`);
	});
}