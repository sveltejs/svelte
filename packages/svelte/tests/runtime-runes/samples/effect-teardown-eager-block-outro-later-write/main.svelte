<script lang="ts">
	import Child from './Child.svelte';

	let count = $state(0);
	let show = $state(true);
	let other = $state(0);
	let later = $state(0);

	$effect(() => {
		if (count > 0) other = 1;
	});

	$effect(() => {
		if (count > 0) show = false;
	});

	$effect(() => {
		if (other > 0) later = 1;
	});

	function fade() {
		return { duration: 100, tick: () => {} };
	}
</script>

<button onclick={() => count++}>increment</button>

{#if show}
	<div transition:fade><Child getOther={() => other} getLater={() => later} /></div>
{/if}
