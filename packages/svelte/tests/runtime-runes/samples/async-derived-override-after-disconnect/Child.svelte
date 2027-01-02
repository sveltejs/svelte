<script lang="ts">
	let { params, load, watching } = $props();
	const data = $derived(await load(params.id));
	const id = $derived(params.id);
	let key = $derived('key-' + id);

	$effect(() => {
		if (watching) console.log(key);
	});
</script>

<button onclick={() => (key = 'override')}>override</button>
<button onclick={() => console.log(key)}>read</button>
<output>{data} {params.query}</output>
