<script lang="ts">
	let selected = $state<string[]>();
</script>

<select multiple bind:value={selected}>
	<option selected>a</option>
	<option selected>b</option>
	<option>c</option>
</select>

<output>{JSON.stringify(selected)}</output>
