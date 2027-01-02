<script>
	import Child from './Child.svelte';

	let a = $state(0);
	let b = $state(0);
	let show = $state(false);
	let source = $derived({ on: !show });

	const queued = [];

	function push(v) {
		if (!v) return v;
		return new Promise((resolve) => queued.push(() => resolve(v)));
	}
</script>

<button onclick={() => a++}>a++</button>
<button onclick={() => (show = true)}>show</button>
<button onclick={() => b++}>b++</button>
<button onclick={() => queued.shift()?.()}>resolve</button>

<p>{await push(a)}</p>

{#if show}
	<Child {source} {b} {push} />
{/if}
