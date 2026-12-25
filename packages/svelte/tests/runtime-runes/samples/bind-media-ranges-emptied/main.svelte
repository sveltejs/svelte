<script lang="ts">
	import type { SvelteMediaTimeRange } from 'svelte/elements';

	let buffered = $state<SvelteMediaTimeRange[]>([]);
	let seekable = $state<SvelteMediaTimeRange[]>([]);
	let played = $state<SvelteMediaTimeRange[]>([]);
</script>

<audio bind:buffered bind:seekable bind:played></audio>
<output>{buffered.length} {seekable.length} {played.length}</output>
