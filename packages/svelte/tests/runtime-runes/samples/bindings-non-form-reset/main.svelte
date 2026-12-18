<script lang="ts">
	let value = $state('hello');
</script>

<fieldset>
	<input bind:value />
</fieldset>
<output>{value}</output>
