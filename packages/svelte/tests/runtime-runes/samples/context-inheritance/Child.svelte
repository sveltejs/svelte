<script lang="ts">
	import { getContext, hasContext, setContext } from 'svelte';

	let { write = false } = $props();
	if (write) setContext('key', undefined);

	const has = hasContext('key');
	const value = getContext('key');
</script>

<p>{has}: {value}</p>
