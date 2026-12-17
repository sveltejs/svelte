<script lang="ts">
	let value = $state(0);
	let last = $state(19);

	function reset(event: KeyboardEvent) {
		if (event.key === 'z') value = 0;
	}
</script>

<select size="4" bind:value onkeydown={reset}>
	{#each Array(19) as _, i}
		<option value={i}>{i}</option>
	{/each}
	<option value={last}>Last</option>
</select>

<output>{value}</output>
<button onclick={() => last++}>Change last option</button>
