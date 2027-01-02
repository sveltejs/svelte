<script lang="ts">
	import { readable, type Readable } from 'svelte/store';

	const live = readable('live', () => {
		console.log('start live');
		return () => console.log('stop live');
	});

	let feed = $state.raw<Readable<string> | null>(live);
	let paused = $state(false);

	const preview = readable('preview', () => {
		feed = null;
		return () => {
			feed = live;
		};
	});
</script>

<button onclick={() => (paused = true)}>preview</button>

{#if paused}{$preview}{:else}{$feed}{/if}
