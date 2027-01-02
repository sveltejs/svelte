<script lang="ts">
	import { getAllContexts, hasContext, setContext } from 'svelte';

	setContext('c', 3);
	setContext('a', 4);
	const contexts = getAllContexts();
	setContext('d', 5);
	const entries = [...contexts].join(' ');

	contexts.delete('b');
	const has = hasContext('b');
	const same = contexts === getAllContexts();
</script>

<p>{entries}</p>
<p>{has} {same}</p>
