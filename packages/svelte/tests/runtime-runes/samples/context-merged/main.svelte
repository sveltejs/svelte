<script lang="ts">
	import { getAllContexts, setContext } from 'svelte';
	import Child from './Child.svelte';

	setContext('a', 1);
	setContext('b', 2);

	const seen = new Set();
</script>

<Child />
<p>{seen.add(getAllContexts()).size}</p>
<p>{seen.add(getAllContexts()).size}</p>
