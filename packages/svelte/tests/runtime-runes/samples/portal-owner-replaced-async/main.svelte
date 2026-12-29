<script lang="ts">
	import { setContext, type Component, type Snippet } from 'svelte';
	import AsyncInline from './AsyncInline.svelte';
	import Portal from './Portal.svelte';
	import PageContent from './Page.svelte';

	let inline = $state(false);
	let teleported = $state(false);
	let Page = $state<Component<{ name: string }> | null>(null);
	const portal = $state<{ content?: Snippet }>({});
	const deferred = Promise.withResolvers<void>();
	setContext('portal', portal);
</script>

<button onclick={() => { inline = true; Page = PageContent; }}>inline</button>
<button onclick={() => (teleported = true)}>teleported</button>
<button onclick={() => deferred.resolve()}>resolve</button>
<output>
	{#if inline}
		<AsyncInline promise={deferred.promise}><Page name="inline" /></AsyncInline>
	{:else if teleported}
		<Portal><Page name="portal" /></Portal>
	{/if}
	{#if portal.content}
		<span>{@render portal.content()}</span>
	{/if}
</output>
