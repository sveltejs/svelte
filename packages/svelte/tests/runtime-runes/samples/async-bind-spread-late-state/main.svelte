<script lang="ts">
	const attrs = { type: 'checkbox' };
	const data = await Promise.resolve({ active: true });
	let checked = $state(data.active);
	let seen = $state<boolean | string>('');
</script>

<input {...attrs} bind:checked on:change={() => (seen = checked)} />

<output>{checked} {seen}</output>
