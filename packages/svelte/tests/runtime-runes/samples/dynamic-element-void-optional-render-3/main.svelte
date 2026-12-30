<script>
	import Child from './Child.svelte';
</script>

{#snippet content()}foo{/snippet}

<Child tag="input" />
<Child tag="br" slots={{ content }} />
