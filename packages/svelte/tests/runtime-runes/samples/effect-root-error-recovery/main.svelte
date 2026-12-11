<script lang="ts">
	import { onDestroy } from 'svelte';

	const items = [{ name: 'item' }];
	let index = $state(0);
	let x = $state(0);
	let seen = $state(0);
	let destroy = () => {};

	onDestroy(() => destroy());

	function observe() {
		// An event handler creates a root outside the component's effect tree.
		destroy = $effect.root(() => {
			$effect(() => {
				seen = x;
			});
		});
	}
</script>

<button onclick={observe}>observe</button>
<button onclick={() => { index = -1; x++; }}>break</button>
<button onclick={() => { index = 0; }}>restore index</button>
<button onclick={() => { x++; }}>x++</button>

{#if items[index].name}<p>shown</p>{/if}
<output>x = {x}, effect saw {seen}</output>
