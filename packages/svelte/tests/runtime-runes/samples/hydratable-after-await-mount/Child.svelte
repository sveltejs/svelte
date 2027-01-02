<script lang="ts">
	import { hydratable } from 'svelte';

	export const value = hydratable('shared', () => 'mounted');
</script>
