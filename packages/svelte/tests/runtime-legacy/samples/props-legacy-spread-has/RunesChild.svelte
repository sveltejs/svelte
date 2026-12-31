<svelte:options runes={true} />

<script lang="ts">
	let { foo = $bindable('default') }: { foo?: string } = $props();
</script>

<p>{foo}</p>