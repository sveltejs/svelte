<script lang="ts">
	import { fade } from 'svelte/transition';

	let { get, set } = $props();
</script>

<svelte:window
	bind:innerWidth={null, (value) => set('windowWidth', value)}
	bind:scrollY={() => get().scroll, (value) => set('scroll', value)}
	bind:online={null, (value) => set('online', value)}
	bind:devicePixelRatio={null, (value) => set('dpr', value)}
/>
<svelte:document
	bind:visibilityState={null, (value) => set('visibility', value)}
	bind:activeElement={null, (value) => set('active', value)}
/>

<div
	style="width: 100px; height: 100px;"
	bind:offsetWidth={null, (value) => set('width', value)}
	bind:contentRect={null, (value) => set('rect', value)}
	bind:contentBoxSize={null, (value) => set('content', value)}
	bind:borderBoxSize={null, (value) => set('border', value)}
	bind:devicePixelContentBoxSize={null, (value) => set('device', value)}
	transition:fade={{ duration: 1000 }}
></div>
