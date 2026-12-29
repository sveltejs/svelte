<script lang="ts">
	import { onMount, type Snippet } from 'svelte';

	let { slot, children }: { slot: { content: Snippet | null }; children: Snippet } = $props();

	onMount(() => {
		slot.content = children;

		return () => {
			slot.content = null;
		};
	});
</script>
