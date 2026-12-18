<script lang="ts">
	import type { Snippet } from 'svelte';
	import Item from './Item.svelte';
	let { children }: { children?: Snippet } = $props();
</script>

<section><Item /></section>
<aside></aside>
{@render children?.()}
