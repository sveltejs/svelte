<script lang="ts">
	const all = ['a', 'b', 'c'];
	let hidden = $state(false);
	let other = $state(0);
	const list = $derived(hidden ? all.slice(1) : all);

	// `count` follows `list.length` one effect later
	let count = $state(3);
	$effect(() => {
		count = list.length;
	});
	const shown = $derived(list.slice(-count));
</script>

<button onclick={() => other++}>unrelated update ({other})</button>
<button onclick={() => (hidden = true)}>hide a</button>
<button onclick={() => (hidden = false)}>show a</button>

<ul>
	{#each shown as name (name)}
		<li {@attach () => () => list}>{name}</li>
	{/each}
</ul>
<p>shown = {shown.join(',')}</p>
