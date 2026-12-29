<script lang="ts">
	import { setContext, type Component, type Snippet } from 'svelte';
	import Portal from './Portal.svelte';
	import PageContent from './Page.svelte';

	let id = $state(0);
	let name = $state('a');
	let Page = $state<Component<{ name: string }> | null>(null);
	let element = $state<HTMLElement>();
	const portal = $state<{ content?: Snippet }>({});
	setContext('portal', portal);

	function navigate() {
		id = 1;
		name = 'b';
		Page = PageContent;
	}

	$effect(() => {
		if (element) console.log(`${name} ${element.dataset.name}`);
	});
</script>

<button onclick={navigate}>navigate</button>
<output>
	{#key id}
		<Portal><Page {name} /></Portal>
	{/key}
	{#if portal.content}
		<span bind:this={element} data-name={name}>{@render portal.content()}</span>
	{/if}
</output>
