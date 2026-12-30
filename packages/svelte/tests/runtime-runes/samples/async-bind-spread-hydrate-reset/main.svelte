<script lang="ts">
	let early = $state(true);
	const attrs = await Promise.resolve({ type: 'checkbox' });
	const defaults = await Promise.resolve({ type: 'checkbox', defaultChecked: true });
	const data = await Promise.resolve({ active: true });
	let late = $state(data.active);
	let edited = $state(data.active);
	let with_default = $state(true);
</script>

<form>
	<input {...attrs} bind:checked={early} />
	<input {...attrs} bind:checked={late} />
	<input {...attrs} bind:checked={edited} />
	<input {...defaults} bind:checked={with_default} />
</form>

<output>{early} {late} {edited} {with_default}</output>
