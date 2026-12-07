<script>
	import List from './List.svelte';
</script>

<List >
	{#snippet header()}
		Title
	{/snippet}
</List>

<List >
	{#snippet footer()}
		<div >Footer</div>
	{/snippet}
</List>

<List ></List>

<List  />