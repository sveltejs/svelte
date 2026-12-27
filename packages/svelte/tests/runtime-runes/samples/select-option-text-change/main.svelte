<script lang="ts">
	let sizes = $state(['small', 'medium']);
	let size = $state('medium');
	let multiple = $state(['medium']);
	let initial = $state('a');
	let stock = $state(1);
</script>

<select bind:value={size}>
	{#each sizes as size}
		<option>{size}</option>
	{/each}
</select>

<select multiple bind:value={multiple}>
	{#each sizes as size}
		<option>{size}</option>
	{/each}
</select>

<select value={size}>
	{#each sizes as size}
		<option>{size}</option>
	{/each}
</select>

<!-- the text is only a label, so changing it must not affect the selection -->
<select value={initial}>
	<option value="a">a ({stock} left)</option>
	<option value="b">b ({stock} left)</option>
</select>

<button onclick={() => (sizes = ['medium', 'large'])}>change sizes</button>
<button onclick={() => stock++}>change stock</button>

<output>{size} {multiple}</output>
