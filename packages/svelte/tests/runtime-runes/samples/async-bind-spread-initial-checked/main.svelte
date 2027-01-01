<script lang="ts">
	let early = $state<boolean>();
	let from_default = $state<boolean>();
	let off = $state(false);
	const attrs = await Promise.resolve({ type: 'checkbox', checked: true });
	let late = $state<boolean>();
	// the server renders `checked` from this default, which a nullish bound value does not mask
	const defaults = await Promise.resolve({ type: 'checkbox', defaultChecked: true });
	// a bound value wins over the spread
	let late_off = $state(false);
</script>

<input {...attrs} bind:checked={early} />
<input {...attrs} bind:checked={late} />
<input {...defaults} bind:checked={from_default} />
<input {...attrs} bind:checked={off} />
<input {...attrs} bind:checked={late_off} />

<output>{early} {late} {from_default} {off} {late_off}</output>
