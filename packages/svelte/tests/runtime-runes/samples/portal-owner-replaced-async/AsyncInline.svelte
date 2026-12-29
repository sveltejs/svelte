<script lang="ts">
	import type { Snippet } from 'svelte';

	let { promise, children }: { promise: Promise<void>; children: Snippet } = $props();

	await promise;
</script>

{@render children()}
