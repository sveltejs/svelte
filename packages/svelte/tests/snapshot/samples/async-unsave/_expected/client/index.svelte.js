import 'svelte/internal/init-operations';
import 'svelte/internal/disclose-version';
import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/client';

var root = $.from_html(`<p> </p>`);
var root_1 = $.from_html(`<p> </p> <!>`, 1);

export default function Async_unsave($$anchor) {
	var fn, obj;

	var $$promises = $.run([
		async () => fn = await Promise.resolve(() => Promise.resolve('hello')),
		() => obj = Promise.resolve({ b: 2 })
	]);

	var fragment = root_1();
	var p = $.first_child(fragment);
	var text = $.only_child(p, true);
	var node = $.sibling(p, 2);

	{
		var consequent = ($$anchor) => {
			let a;
			let computed_const;
			let c;
			let d;
			let e;

			var promises = $.run([
				async () => a = await $.async_derived(async () => {
					try {
						return (await $.save(1))() + 2;
					} finally {
						$.unsave();
					}
				}),
				() => $$promises[1].promise,
				async () => computed_const = await $.async_derived(async () => {
					try {
						const { b = 1 } = (await $.save(obj))();

						return { b };
					} finally {
						$.unsave();
					}
				}),

				async () => {
					c = await $.async_derived(async () => {
						try {
							return (await $.save(1))() + 2;
						} finally {
							$.unsave();
						}
					});

					d = await 3;
				},

				async () => {
					try {
						return e = (await $.save(1))() + 2;
					} finally {
						$.unsave();
					}
				}
			]);

			var p_1 = root();
			var text_1 = $.only_child(p_1);

			$.template_effect(() => $.set_text(text_1, `${$.get(a) ?? ''} ${$.get(computed_const).b ?? ''} ${$.get(c) ?? ''} ${d ?? ''} ${e}`), void 0, void 0, [promises[0], promises[2], promises[3], promises[4]]);
			$.append($$anchor, p_1);
		};

		$.if(node, ($$render) => {
			if (true) $$render(consequent);
		});
	}

	$.template_effect(($0) => $.set_text(text, $0), void 0, [() => fn()], [$$promises[0]]);
	$.append($$anchor, fragment);
}