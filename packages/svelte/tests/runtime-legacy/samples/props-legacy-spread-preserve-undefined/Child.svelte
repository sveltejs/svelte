<script>
	export let value = 'default';
</script>

<p>{value}</p>
<button on:click={() => (value = 'local')}>update local value</button>
