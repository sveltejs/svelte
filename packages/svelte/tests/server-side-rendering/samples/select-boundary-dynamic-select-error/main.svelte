<script>
	let nothing = $state();

	function fail() {
		throw new Error('nope');
	}
</script>

<svelte:boundary>
	<svelte:element this={'select'}>
		<option>{fail()}</option>
	</svelte:element>

	{#snippet failed()}
		<select>
			<option>a</option>
			<option value={nothing}>b</option>
		</select>
	{/snippet}
</svelte:boundary>
