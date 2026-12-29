<script lang="ts">
	let checked = $state(true);
	let override = $state<boolean | undefined>(undefined);
	const base = await Promise.resolve({ type: 'checkbox' });
	let attrs = $derived({ ...base, checked: override });
</script>

<form>
	<input name="active" {...attrs} bind:checked />
</form>
<button onclick={() => (override = true)}>override</button>
<output>{checked}</output>
