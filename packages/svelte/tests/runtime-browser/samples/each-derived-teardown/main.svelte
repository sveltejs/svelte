<script>
	const all = ['a', 'b', 'c'];
	let hidden = $state(false);
	let other = $state(0);
	const list = $derived(hidden ? all.slice(1) : all);

	let count = $state(3);
	$effect(() => {
		count = list.length;
	});

	const shown = $derived(list.slice(-count));
</script>

<button id="other" onclick={() => other++}>unrelated update ({other})</button>
<button id="hide" onclick={() => (hidden = true)}>hide a</button>
<button id="show" onclick={() => (hidden = false)}>show a</button>

<ul>
	{#each shown as name (name)}
		<li {@attach () => () => list}>{name}</li>
	{/each}
</ul>
<p>shown = {shown.join(',')}</p>
