<script lang="ts">
	let y = $state(40);
</script>

<form style="height: 100px; overflow: auto" bind:scrollTop={y}>
	<input type="hidden" name="scrollTop" value={y} />
	<section style="height: 500px"></section>
</form>

<output>{y}</output>
