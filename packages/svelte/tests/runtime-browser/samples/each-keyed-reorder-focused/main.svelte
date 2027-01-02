<script>
	let rows = $state([
		{ id: 1, text: 'first row' },
		{ id: 2, text: 'second row' },
		{ id: 3, text: 'third row' }
	]);

	function swap() {
		rows = [rows[1], rows[0], rows[2]];
	}
</script>

<button onclick={swap}>Swap first two</button>
<button onclick={() => (rows = [rows[2], rows[0], rows[1]])}>Move last to start</button>
<section>
	{#each rows as row (row.id)}
		<label>{row.id}<input bind:value={row.text} /></label>
		<small>{row.text}</small>
	{/each}
</section>
