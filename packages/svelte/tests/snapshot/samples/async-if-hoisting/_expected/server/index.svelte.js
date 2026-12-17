import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/server';

export default function Async_if_hoisting($$renderer) {
	$$renderer.child_block(async ($$renderer) => {
		try {
			if ((await $.save(Promise.resolve(true)))()) {
				$$renderer.push('<!--[0-->');
				$$renderer.push(async () => $.escape(await Promise.resolve('yes yes yes')));
			} else {
				$$renderer.push('<!--[-1-->');
				$$renderer.push(async () => $.escape(await Promise.reject('no no no')));
			}
		} finally {
			$.unsave();
		}
	});

	$$renderer.push(`<!--]-->`);
}