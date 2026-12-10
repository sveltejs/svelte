<script lang="ts">
	let checked = $state(true);
	let value = $state<string | null>('yes');
</script>

<form>
	<input type="checkbox" name="field" bind:checked value={undefined} />
	<input type="checkbox" name="field" bind:checked {value} />
	<input type="checkbox" name="field" checked {...{ value }} />
	<input type="radio" name="field" checked {value} />
	<input type="checkbox" name="default" checked {...{ defaultValue: 'fallback', value: undefined }} />
</form>

<button onclick={() => (value = null)}>clear</button>
<button onclick={() => (value = '')}>set empty</button>
