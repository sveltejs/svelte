<script lang="ts">
	import { flushSync } from 'svelte';

	$effect(() => {
		console.log('effect');
	});

	flushSync();
</script>

<p>hello</p>
