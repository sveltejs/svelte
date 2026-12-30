<script>
	let a = $state(0);
	let b = $state(0);
	let trigger = $state(0);
	let items = $state.raw([{ a: { b: 'hi' } }]);

	const queued = [];

	function push(v) {
		if (v === 0) return v;
		return new Promise((fulfil) => queued.push(() => fulfil(v)));
	}

	$effect(() => {
		if (trigger === 0) return;
		items = [];
		b = trigger;
	});
</script>

<button onclick={() => { a++; b++; }}>a</button>
<button onclick={() => trigger++}>trigger</button>
<button onclick={() => queued.shift()?.()}>resolve</button>

<p>{await push(a)} {b}</p>

{#each items as item, i}
	{#if items[i].a}
		<span>{items[i].a.b}</span>
	{/if}
{/each}
