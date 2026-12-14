<script lang="ts">
	import { setContext } from 'svelte';
	import Child from './Child.svelte';

	setContext('label', 'parent');
</script>

<Child label={await Promise.resolve('child')} />
