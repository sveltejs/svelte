<script lang="ts">
	import { getAllContexts, setContext } from 'svelte';
	import Child from './Child.svelte';

	setContext('key', 'parent');
	getAllContexts()[Symbol.iterator] = () => {
		throw new Error('Unexpected copy of parent contexts');
	};
</script>

<Child write />
<Child />
