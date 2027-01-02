<script lang="ts">
	let { load, value }: { load: (value: number) => Promise<number>; value: number } = $props();

	await load(-1);
	let title = $derived(await load(value));
</script>

<p>{title}</p>
