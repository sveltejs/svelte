<script lang="ts">
	let checked = $state(false);
	let indeterminate = $state(true);
	let seen = $state<boolean>();

	const attrs = await Promise.resolve({ title: 'x' });
</script>

<input
	type="checkbox"
	{...attrs}
	bind:indeterminate
	bind:checked
	on:change={() => (seen = indeterminate)}
/>
<output>{checked} {indeterminate} {seen}</output>
