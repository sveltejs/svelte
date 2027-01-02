<script lang="ts">
	import Bindings from './Bindings.svelte';

	const saved = $state({
		width: 0,
		rect: null as DOMRectReadOnly | null,
		content: [] as readonly ResizeObserverSize[],
		border: [] as readonly ResizeObserverSize[],
		device: [] as readonly ResizeObserverSize[],
		windowWidth: 0,
		scroll: 0,
		online: false,
		dpr: 0,
		visibility: '',
		active: null as Element | null
	});
	let item = $state<typeof saved | null>(saved);

	function set<K extends keyof typeof saved>(key: K, value: (typeof saved)[K]) {
		// Close over the live condition value, not an inert prop snapshot.
		item![key] = value;
	}
</script>

<button onclick={() => (item = item ? null : saved)}>toggle</button>

{#if item}
	<Bindings get={() => item!} {set} />
{/if}

<output>{JSON.stringify(item && {
	width: item.width,
	rect: item.rect?.width,
	content: item.content?.[0]?.inlineSize,
	border: item.border?.[0]?.inlineSize,
	device: item.device?.[0]?.inlineSize,
	windowWidth: item.windowWidth,
	scroll: item.scroll,
	online: item.online,
	dpr: item.dpr,
	visibility: item.visibility
})}</output>
