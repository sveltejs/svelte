import 'svelte/internal/flags/async';
import * as $ from 'svelte/internal/server';

export default function Async_if_chain($$renderer) {
	function complex1() {
		return 1;
	}

	let foo = true;
	var blocking;
	var $$promises = $$renderer.run([async () => blocking = await $.async_derived(() => foo)]);

	$$renderer.async_block([$$promises[0]], ($$renderer) => {
		if (foo) {
			$$renderer.push(`<!--[0-->foo`);
		} else if (bar) {
			$$renderer.push(`<!--[1-->bar`);
		} else {
			$$renderer.push(`<!--[-1-->else`);
		}
	});

	$$renderer.push(`<!--]--> `);

	$$renderer.async_block([$$promises[0]], async ($$renderer) => {
		try {
			if ((await $.save(foo))()) {
				$$renderer.push(`<!--[0-->foo`);
			} else if (bar) {
				$$renderer.push(`<!--[1-->bar`);
			} else {
				$$renderer.push('<!--[-1-->');

				$$renderer.child_block(async ($$renderer) => {
					try {
						if ((await $.save(baz))()) {
							$$renderer.push(`<!--[0-->baz`);
						} else {
							$$renderer.push(`<!--[-1-->else`);
						}
					} finally {
						$.unsave();
					}
				});

				$$renderer.push(`<!--]-->`);
			}
		} finally {
			$.unsave();
		}
	});

	$$renderer.push(`<!--]--> `);

	$$renderer.async_block([$$promises[0]], async ($$renderer) => {
		try {
			if ((await $.save(foo))() > 10) {
				$$renderer.push(`<!--[0-->foo`);
			} else if (bar) {
				$$renderer.push(`<!--[1-->bar`);
			} else {
				$$renderer.push('<!--[-1-->');

				$$renderer.async_block([$$promises[0]], async ($$renderer) => {
					try {
						if ((await $.save(foo))() > 5) {
							$$renderer.push(`<!--[0-->baz`);
						} else {
							$$renderer.push(`<!--[-1-->else`);
						}
					} finally {
						$.unsave();
					}
				});

				$$renderer.push(`<!--]-->`);
			}
		} finally {
			$.unsave();
		}
	});

	$$renderer.push(`<!--]--> `);

	if (simple1) {
		$$renderer.push(`<!--[0-->foo`);
	} else if (simple2 > 10) {
		$$renderer.push(`<!--[1-->bar`);
	} else if (complex1() * complex2 > 100) {
		$$renderer.push(`<!--[2-->baz`);
	} else {
		$$renderer.push(`<!--[-1-->else`);
	}

	$$renderer.push(`<!--]--> `);

	$$renderer.async_block([$$promises[0]], ($$renderer) => {
		if (blocking() > 10) {
			$$renderer.push(`<!--[0-->foo`);
		} else if (blocking() > 5) {
			$$renderer.push(`<!--[1-->bar`);
		} else {
			$$renderer.push(`<!--[-1-->else`);
		}
	});

	$$renderer.push(`<!--]-->`);
}