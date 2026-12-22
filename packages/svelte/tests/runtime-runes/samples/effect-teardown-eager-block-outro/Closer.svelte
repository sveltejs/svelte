<script lang="ts">
	import { unmount } from 'svelte';

	let { toast }: { toast: Record<string, any> } = $props();
	unmount(toast, { outro: true });
</script>
