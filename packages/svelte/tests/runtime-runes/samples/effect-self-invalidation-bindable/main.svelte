<script lang="ts">
	import Child from './Child.svelte';

	let value = $state({ count: 0 });
</script>

<Child bind:value />
<p>count: {value.count}</p>
