<script lang="ts">
	let defaultValue: string | null | undefined = $state();
	let value = $state('yes');
	let group: string[] = $state(['yes']);
</script>

<!-- the `value` of these inputs reflects the attribute, and with it the default -->
<form>
	<input type="checkbox" {...{ value: 'yes', defaultValue }} />
	<input type="checkbox" {...{ defaultValue, value: 'yes' }} />
	<input type="hidden" {...{ value: 'yes', defaultValue }} />
	<input type="hidden" {...{ value: 'yes', defaultValue: null }} />
	<input type="hidden" {...{ defaultValue: null, value: 'yes' }} />
	<input type="hidden" value="yes" {defaultValue} />
	<input type="hidden" {value} {defaultValue} />
	<input type="hidden" {defaultValue} {value} />
	<input type="checkbox" bind:group {value} {defaultValue} />
	<svelte:element this={'input'} type="hidden" value="yes" {defaultValue} />
</form>

<button onclick={() => (defaultValue = defaultValue === null ? undefined : null)}>toggle</button>
