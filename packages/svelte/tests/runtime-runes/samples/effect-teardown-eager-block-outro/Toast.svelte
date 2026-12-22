<script lang="ts">
	import { fade } from 'svelte/transition';

	let { read }: { read: () => string } = $props();

	$effect(() => () => console.log(read()));
</script>

<p out:fade|global={{ duration: 100 }}>toast</p>
