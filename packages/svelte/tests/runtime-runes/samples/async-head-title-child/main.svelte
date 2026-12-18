<script lang="ts">
	import Page from './Page.svelte';

	const name = await Promise.resolve('Page');
</script>

<Page {name} />
