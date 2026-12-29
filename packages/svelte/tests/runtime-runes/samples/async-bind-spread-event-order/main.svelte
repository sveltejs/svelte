<script lang="ts">
	let checked = $state(false);
	let seen = $state('');

	const attrs = await Promise.resolve({ title: 'x' });
</script>

<input type="checkbox" {...attrs} bind:checked on:change={() => (seen = `${checked}`)} />

<output>{seen}</output>
