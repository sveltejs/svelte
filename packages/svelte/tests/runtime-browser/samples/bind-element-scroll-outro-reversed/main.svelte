<script lang="ts">
	import { fade } from 'svelte/transition';

	let visible = $state(true);
	let y = $state<number | null>(80);
</script>

{#if visible}
	<div transition:fade={{ duration: 10000 }} style="height: 100px; overflow: auto" bind:scrollTop={y}>
		<section style="height: 500px"></section>
	</div>
{/if}

<button onclick={() => (visible = !visible)}>toggle</button>
<button onclick={() => (y = 20)}>20</button>
<button onclick={() => (y = null)}>null</button>
<output>{y}</output>
