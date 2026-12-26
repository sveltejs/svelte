<script lang="ts">
	import { getContext, onMount, type Snippet } from 'svelte';

	let { children }: { children: Snippet } = $props();
	const portal = getContext<{ content?: Snippet }>('portal');

	onMount(() => {
		portal.content = children;
		return () => {
			portal.content = undefined;
		};
	});
</script>
