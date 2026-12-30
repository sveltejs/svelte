<script lang="ts">
	let value = $state('initial');
</script>

<form>
	<input name="elements" defaultValue="initial" bind:value />
	<button type="reset">Reset</button>
</form>

<output>{value}</output>
