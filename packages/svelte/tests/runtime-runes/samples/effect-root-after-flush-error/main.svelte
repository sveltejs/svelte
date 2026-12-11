<script module>
	// a separate effect root, created outside any component
	let x = $state(0);
	let seen = $state(0);

	$effect.root(() => {
		$effect(() => {
			seen = x;
		});
	});
</script>

<script>
	const items = [{ name: 'item' }];
	let index = $state(0);
</script>

<button onclick={() => { index = -1; x++; }}>break</button>
<button onclick={() => { index = 0; }}>restore</button>
<button onclick={() => { x++; }}>increment</button>

{#if items[index].name}<p>shown</p>{/if}
<output>x = {x}, effect saw {seen}</output>
