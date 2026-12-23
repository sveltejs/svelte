<script>
	import { writable } from 'svelte/store';

	const store = writable({ secret: '' });
	const row = JSON.parse(
		'{"secret":"excluded","__proto__":{"secret":"inherited"},"kept":"kept"}'
	);
	let rest;

	for ({ secret: $store.secret, ...rest } of [row]) {
		// Exercise assignment lowering for a store-backed member target.
	}
</script>

<p>{Object.getPrototypeOf(rest) === Object.prototype}</p>
<p>{Object.hasOwn(rest, '__proto__')}</p>
<p>{'secret' in rest}</p>
<p>{rest.kept}</p>
