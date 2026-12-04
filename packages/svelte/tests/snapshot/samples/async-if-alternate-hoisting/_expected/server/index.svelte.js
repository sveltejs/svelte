import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/server';

export default function Async_if_alternate_hoisting($$renderer) {
	$$renderer.child_block(async ($$renderer) => {
		try {
			if ((await $.save(Promise.resolve(false)))()) {
				$$renderer.push('<!--[0-->');

				$$renderer.push(async () => {
					try {
						return $.escape((await $.save(Promise.reject('no no no')))());
					} finally {
						$.unsave();
					}
				});
			} else {
				$$renderer.push('<!--[-1-->');

				$$renderer.push(async () => {
					try {
						return $.escape((await $.save(Promise.resolve('yes yes yes')))());
					} finally {
						$.unsave();
					}
				});
			}
		} finally {
			$.unsave();
		}
	});

	$$renderer.push(`<!--]-->`);
}