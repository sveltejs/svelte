<script lang="ts">
	const field = { type: 'checkbox', checked: false };
	// the shape of a remote form field without a value
	const remote = {
		type: 'checkbox',
		get checked() {
			return undefined;
		}
	};
	const data = await new Promise<boolean>((resolve) => setTimeout(() => resolve(false), 100));
	let checked_by_user = $state(data);
	let unchecked_by_user = $state(!data);
</script>

<form>
	<input name="checked_by_user" {...field} bind:checked={checked_by_user} />
	<input name="unchecked_by_user" {...remote} bind:checked={unchecked_by_user} />
</form>

<output>{checked_by_user} {unchecked_by_user}</output>
