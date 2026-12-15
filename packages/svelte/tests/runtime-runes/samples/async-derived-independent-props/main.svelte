<script lang="ts">
	let { one, two } = $props();
	const a = $derived(await one());
</script>

{#if a}<p>{a}</p>{/if}
<output>{await two()}</output>
