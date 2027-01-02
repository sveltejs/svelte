import 'svelte/internal/init-operations';
import 'svelte/internal/disclose-version';
import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/client';

var root = $.from_html(`<p> </p>`);

export default function Async_const($$anchor) {
	var fragment = $.comment();
	var node = $.first_child(fragment);

	{
		var consequent = ($$anchor) => {
			let a;
			var promises = $.run([async () => a = await $.async_derived(() => 1)]);
			let b;

			var promises_1 = $.run([
				() => $.wait([promises[0]]),
				() => b = $.derived(() => $.get(a) + 1)
			]);

			var p = root();
			var text = $.only_child(p, true);

			$.template_effect(() => $.set_text(text, $.get(b)), void 0, void 0, [promises_1[1]]);
			$.append($$anchor, p);
		};

		$.if(node, ($$render) => {
			if (true) $$render(consequent);
		});
	}

	$.append($$anchor, fragment);
}