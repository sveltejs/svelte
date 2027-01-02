<script lang="ts">
	import type { SvelteMediaTimeRange } from 'svelte/elements';

	let seekable = $state<SvelteMediaTimeRange[]>([]);
</script>

<audio bind:seekable></audio>
<output>{seekable[0]?.end}</output>
