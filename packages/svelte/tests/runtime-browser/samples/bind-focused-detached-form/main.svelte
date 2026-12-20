<script lang="ts">
	let focused = $state(false);
</script>

{#if true}
	<form><input name="activeElement" bind:focused /></form>
{/if}
<output>{focused}</output>
