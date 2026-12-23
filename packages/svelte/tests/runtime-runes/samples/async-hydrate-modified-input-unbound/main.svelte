<script lang="ts">
	let value = $state('');
</script>

<input type="text" value={await Promise.resolve(value)}>
<input type="text" {...{ value: await Promise.resolve(value) }}>
<input type="text" defaultValue="server" value={await Promise.resolve(value)}>
<button onclick={() => (value = 'updated')}>update value</button>
