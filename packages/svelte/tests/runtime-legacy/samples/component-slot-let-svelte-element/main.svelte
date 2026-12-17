<script>
	import Nested from './Nested.svelte';
</script>

<Nested>
	<svelte:element this="p" on:click={() => console.log(count)} slot="foo" let:count>
		{count}
	</svelte:element>
</Nested>
