<script lang="ts">
	import Child from './Child.svelte';

	let obj = $state({ a: 0 });
</script>

<Child {obj} />
