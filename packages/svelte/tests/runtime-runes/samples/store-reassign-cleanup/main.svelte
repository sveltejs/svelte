<script lang="ts">
	import { readable, writable, type Readable } from 'svelte/store';

	let id = 0;
	const a: Readable<number> = readable(0, (set) => set(++id));
	const b: Readable<number> = writable(100);

	let store = $state.raw<Readable<number> | null>(a);
	let assign = false;

	$effect(() => {
		console.log('open', $store);

		return () => {
			if (assign) store = b;
			console.log('close', $store);
		};
	});

	function reset() {
		store = null;
		store = a;
	}
</script>

<button onclick={reset}>reset</button>
<button
	onclick={() => {
		reset();
		console.log('read', $store);
	}}
>
	reset and read
</button>
<button onclick={() => (store = b)}>switch</button>
<button
	onclick={() => {
		assign = true;
		reset();
	}}
>
	assign in cleanup
</button>

<p>{$store}</p>
