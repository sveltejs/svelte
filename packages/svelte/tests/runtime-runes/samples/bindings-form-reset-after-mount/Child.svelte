<script lang="ts">
	let value = $state('edited');
</script>

<form>
	<input defaultValue="initial" bind:value />
</form>
<output>{value}</output>
