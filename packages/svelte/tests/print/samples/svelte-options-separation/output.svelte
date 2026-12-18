<svelte:options runes />

<script module>
	export const label = 'label';
</script>

<script>
	let count = $state(0);
</script>

<button onclick={() => count++}>{label}: {count}</button>
