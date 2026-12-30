<script lang="ts">
	let { value, other, type } = $props();
	let checked = $state(true);
</script>

<form>
	<input type="checkbox" name="field" bind:checked {value} />
	<input type="checkbox" name="field" bind:checked value={other} />
	<input type="radio" name="choice" checked {value} />
	<input type="checkbox" name="default" checked defaultValue="fallback" {value} />
	<input type="checkbox" name="checked" defaultChecked bind:checked {value} />
	<input name="dynamic" checked value={other} {type} />
</form>
