<script lang="ts">
	let { params, load } = $props();
	const data = $derived(await load(params.id));
	const id = $derived(params.id);
	const key = $derived('key-' + id);

	$effect(() => console.log(key));
</script>

<output>{data} {params.query}</output>
