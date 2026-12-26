<script lang="ts">
	import { setContext, type Component, type Snippet } from 'svelte';
	import Portal from './Portal.svelte';
	import Inline from './Inline.svelte';
	import PageContent from './PageContent.svelte';

	let Layout = $state(Portal);
	let Page = $state<Component | null>(null);
	const portal = $state<{ content?: Snippet }>({});
	setContext('portal', portal);

	function navigate() {
		Layout = Inline;
		Page = PageContent;
	}
</script>

<button onclick={navigate}>navigate</button>
<output>
	<Layout><Page /></Layout>
	{#if portal.content}
		<span>{@render portal.content()}</span>
	{/if}
</output>
