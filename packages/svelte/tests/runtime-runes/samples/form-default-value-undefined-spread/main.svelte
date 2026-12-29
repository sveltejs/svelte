<script lang="ts">
	let defaultValue: string | undefined = $state();
	const rest = {};
</script>

<form>
	<input value="current" {defaultValue} />
	<input value="current" {...{ defaultValue }} />
	<input value="current" {defaultValue} {...rest} />
	<input {...{ value: 'current', defaultValue }} />
	<svelte:element this={'input'} value="current" {defaultValue} />
	<textarea value="current" {...{ defaultValue }}></textarea>
	<input type="checkbox" {...{ value: 'checkbox', defaultValue }} />
</form>
