<script lang="ts">
	let checked = $state(false);
	let log = $state<string[]>([]);

	const attrs = await Promise.resolve({ title: 'x' });
</script>

<input
	type="checkbox"
	{...attrs}
	on:change={() => log.push(`before:${checked}`)}
	bind:checked
	on:change={() => log.push(`after:${checked}`)}
/>

<output>{log.join(',')}</output>
