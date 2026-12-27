<script lang="ts">
	const initial = await Promise.resolve(80);
	let y = $state(initial);
</script>

<div bind:scrollTop={y}></div>
<output>{y}</output>
