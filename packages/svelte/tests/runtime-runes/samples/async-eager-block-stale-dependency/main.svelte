<script lang="ts">
	let clear = $state(false);
	let item = $state.raw<{ name: string } | null>({ name: 'one' });
	let open = $state(true);

	$effect(() => {
		if (clear) item = null;
	});

	$effect(() => {
		if (clear) open = false;
	});
</script>

<button onclick={() => (clear = true)}>clear</button>

{#if item && open}
	<span {@attach () => () => console.log(item!.name)}>{item.name}</span>
{/if}
