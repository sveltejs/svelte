<script lang="ts">
	import Child from './Child.svelte';

	let count = $state(0);
</script>

<button onclick={() => count++}>update parent</button>
<Child value={count} trigger={count} />
