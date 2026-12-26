<script>
	import { fromStore } from 'svelte/store';
	import { fade } from 'svelte/transition';
	import { store } from './store.js';

	const value = fromStore(store);
	let visible = $state(false);
</script>

<button onclick={() => (visible = !visible)}>toggle</button>

{#if visible}
	<div transition:fade={{ value: value.current }}>content</div>
{/if}
