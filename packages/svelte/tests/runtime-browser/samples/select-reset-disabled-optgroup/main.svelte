<script lang="ts">
	let value = $state<string>();
</script>

<form>
	<select bind:value>
		<optgroup label="Unavailable" disabled>
			<option>Sold out</option>
		</optgroup>
		<option>Standard</option>
		<option>Express</option>
	</select>
</form>

<output>{value}</output>
