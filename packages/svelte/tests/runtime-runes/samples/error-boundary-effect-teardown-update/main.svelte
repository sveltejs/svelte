<script lang="ts">
	import Child from './Child.svelte';
</script>

<svelte:boundary onerror={(error) => console.log(String(error))}>
	<Child />

	{#snippet failed()}
		<p>caught</p>
	{/snippet}
</svelte:boundary>
