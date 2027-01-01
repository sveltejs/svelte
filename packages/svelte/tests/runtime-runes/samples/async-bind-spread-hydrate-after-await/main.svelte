<script lang="ts">
	const attrs = await Promise.resolve({ type: 'checkbox' });
	let checked = $state(true);
	let seen = $state<boolean | string>('');
</script>

<input {...attrs} bind:checked on:change={() => (seen = checked)} />
<output>{checked} {seen}</output>
