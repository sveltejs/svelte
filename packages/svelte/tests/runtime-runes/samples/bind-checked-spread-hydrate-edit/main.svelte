<script lang="ts">
	let with_getter = $state(true);
	let with_defaults = $state(true);
	let with_value = $state(false);

	let override = $state<boolean>();

	// the shape of a remote form field
	const field = {
		type: 'checkbox',
		get checked() {
			return override;
		}
	};
	const defaults = {
		type: 'checkbox',
		defaultChecked: undefined,
		get checked() {
			return undefined;
		}
	};
</script>

<input {...field} bind:checked={with_getter} />
<input {...defaults} bind:checked={with_defaults} />
<input type="checkbox" {...{ checked: false }} bind:checked={with_value} />
<button onclick={() => (override = true)}>override</button>

<output>{with_getter} {with_defaults} {with_value}</output>
