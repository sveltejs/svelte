<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	let { portal, children }: { portal: { content: Snippet | null }; children: Snippet } = $props();

	onMount(() => {
		portal.content = children;
		return () => {
			portal.content = null;
		};
	});
</script>
