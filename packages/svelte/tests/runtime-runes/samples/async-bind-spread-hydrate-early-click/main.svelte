<script lang="ts">
	const attrs = { type: 'checkbox' };
	const data = await Promise.resolve({ active: true });
	let checked = $state(data.active);
</script>

<input {...attrs} bind:checked />

<output>{checked}</output>
