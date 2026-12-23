<script lang="ts">
	let { one, two } = $props();
	const config = { base: 40 };
	const id = config.base + 1;
	const key = $derived(id + 1);
	const a = $derived(await one(id));
</script>

{#if a}<p>{a}</p>{/if}
<output>{await two(key)}</output>
