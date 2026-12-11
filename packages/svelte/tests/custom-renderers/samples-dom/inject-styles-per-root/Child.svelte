<svelte:options customRenderer="../../_renderer.ts" />

<script>
	let { label } = $props();
</script>

<p>{label}</p>

<style>
	p {
		color: purple;
	}
</style>
