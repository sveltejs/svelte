<script lang="ts">
	let defaultValue = $state<string | null | undefined>();
	let current = $state('current');
</script>

<input value={current} defaultValue={undefined} />

<form>
	<input {defaultValue} />
	<textarea {...{ defaultvalue: defaultValue }}></textarea>
	<input type="checkbox" checked {defaultValue} />
	<input value="current" {defaultValue} />
	<input value="current" {...{ defaultValue: undefined }} />
	<textarea defaultValue={undefined}>current</textarea>
	<svelte:element this={'input'} defaultvalue={null} />
</form>

<button onclick={() => (defaultValue = 'initial')}>set</button>
<button onclick={() => (defaultValue = null)}>clear</button>
<button onclick={() => (current = 'next')}>change value</button>
