<script lang="ts">
	import Child from './Child.svelte';
</script>

<output>
	<svelte:boundary>
		<Child />

		{#snippet pending()}
			<p>pending</p>
		{/snippet}
	</svelte:boundary>
</output>
