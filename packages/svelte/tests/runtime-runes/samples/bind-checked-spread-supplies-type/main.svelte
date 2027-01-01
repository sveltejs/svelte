<script lang="ts">
	let checked = $state(false);
	const attrs: { type: string } = { type: 'checkbox' };
</script>

<input {...attrs} bind:checked />
<output>{checked}</output>
