<script lang="ts">
	import { flushSync, unmount } from 'svelte';

	let { toasts }: { toasts: Record<string, any>[] } = $props();

	flushSync();

	const toast = toasts.pop();
	if (toast) unmount(toast);
</script>
