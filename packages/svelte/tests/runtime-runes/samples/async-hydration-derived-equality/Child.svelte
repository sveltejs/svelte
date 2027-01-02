<script lang="ts">
	let { params, load } = $props();
	const data = $derived(await load(params.id));
	const id = $derived(params.id);
	const visible = $derived(id !== 'hidden');
	const key = $derived('key-' + id);

	// The block reads visible during traversal. Only the queued effect reads key.
	$effect(() => {
		if (visible) console.log(key);
	});
</script>

{#if visible}
	<output>{data} {params.query}</output>
{/if}
