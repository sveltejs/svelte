<script lang="ts">
	let value = $state('initial');
</script>

<form>
	<input defaultValue="initial" bind:value />
</form>
<output>{value}</output>
