<script lang="ts">
	import { load } from './load.js';

	let { n }: { n: number } = $props();
	const title = $derived(await load(`title ${n}`));
</script>

<h2>{title}</h2>
