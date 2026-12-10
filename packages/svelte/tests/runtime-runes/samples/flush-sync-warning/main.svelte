<script lang="ts">
	import { flushSync, onMount } from 'svelte';

	flushSync();

	let value = $derived.by(() => {
		return flushSync(() => 42);
	});

	$effect.pre(() => {
		flushSync();
	});

	onMount(() => {
		flushSync();
	});

	$effect(() => {
		flushSync();
	});
</script>

<button onclick={() => flushSync()}>flush from an event handler</button>
<output>{value}</output>
