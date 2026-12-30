<script>
	let defaultValue = $state();
	const rest = {};
</script>

<form>
	<input type="checkbox" checked name="direct" {defaultValue} />
	<input type="checkbox" checked name="spread" {...{ defaultValue }} />
	<input type="checkbox" checked name="both" {defaultValue} {...rest} />
	<svelte:element this={'input'} type="checkbox" checked name="dynamic" {defaultValue} />
	<input type="checkbox" checked name="control" />
</form>

<button onclick={() => (defaultValue = defaultValue === undefined ? null : undefined)}>toggle</button>
<button onclick={() => (defaultValue = 'default')}>set</button>
