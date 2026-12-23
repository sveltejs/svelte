<svelte:options customRenderer={null} />

<script lang="ts">
	let { item, log }: { item: string; log: (item: string, width: number) => void } = $props();
</script>

<div bind:clientWidth={null, (width: number) => log(item, width)}>{item}</div>
