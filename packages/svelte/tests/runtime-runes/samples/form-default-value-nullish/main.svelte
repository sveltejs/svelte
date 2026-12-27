<script lang="ts">
	let value: string | undefined = $state();
	const props = { defaultValue: null };
</script>

<form>
	<input defaultValue={undefined} />
	<input defaultValue={null} />
	<input defaultValue={value} />
	<input {...{ defaultValue: value }} />
	<input {...props} />
	<textarea defaultValue={value}></textarea>
	<input value="current" defaultValue={value} />
</form>

<button onclick={() => (value = 'default')}>set</button>
<button onclick={() => (value = undefined)}>clear</button>
