<script lang="ts">
	let items = $state.raw([0]);
</script>

<div
	{@attach () => {
		items = [1];
	}}
></div>

{#each items as item}<p>{item}</p>{/each}
