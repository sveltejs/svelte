<script lang="ts">
	import Page from './Page.svelte';

	let server = $state(true);

	$effect.pre(() => {
		server = false;
	});
</script>

{#if server}<Page />{/if}
