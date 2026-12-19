<script>
	import { linear } from 'svelte/easing';
	import { scale } from 'svelte/transition';

	let intro = $state(false);
	let outro = $state(true);
</script>

<button onclick={() => (intro = true)}>Start intro</button>
<button onclick={() => (outro = false)}>Start outro</button>

{#if intro}
	<p style="opacity: 0" in:scale={{ opacity: 1, duration: 100, easing: linear }}>Intro</p>
{/if}
{#if outro}
	<p style="opacity: 0.6" out:scale={{ opacity: 0.9, duration: 100, easing: linear }}>Outro</p>
{/if}
