<script lang="ts">
	import { flushSync, onDestroy } from 'svelte';

	const destroy = $effect.root(() => {
		$effect(() => {
			console.log('init effect');
		});

		flushSync();
		console.log('after init flushSync');
	});

	onDestroy(destroy);
</script>

<output>ready</output>
