<script>
	import { writable } from 'svelte/store';

	const a = writable(1);
	const b = writable(10);

	let store = a;
	let visible = true;

	function swap() {
		store = b;
		store = a;
	}
</script>

<button on:click={swap}>swap</button>
<button on:click={() => (visible = !visible)}>toggle</button>
<button on:click={() => (store = store === a ? b : a)}>switch</button>
<button on:click={() => a.update((n) => n + 1)}>increment</button>

<p>{visible ? $store : 'hidden'}</p>
