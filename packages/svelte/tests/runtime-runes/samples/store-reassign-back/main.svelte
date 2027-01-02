<script>
	import { writable } from 'svelte/store';

	const a = writable(1);
	const b = writable(10);

	let store = $state.raw(a);
	let visible = $state(true);

	function swap() {
		store = b;
		store = a;
	}
</script>

<button onclick={swap}>swap</button>
<button onclick={() => (visible = !visible)}>toggle</button>
<button onclick={() => (store = store === a ? b : a)}>switch</button>
<button onclick={() => a.update((n) => n + 1)}>increment</button>

<p>{visible ? $store : 'hidden'}</p>
