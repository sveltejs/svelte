<script>
	import List from './List.svelte';
</script>

<List let:item>
	<svelte:fragment slot="header">Title</svelte:fragment>
</List>

<List let:item>
	<div slot="footer">Footer</div>
</List>

<List let:item></List>

<List let:item />
