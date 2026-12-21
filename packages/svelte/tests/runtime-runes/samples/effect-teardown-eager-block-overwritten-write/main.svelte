<script lang="ts">
	import Child from './Child.svelte';

	let count = $state(0);
	let show = $state(true);
	let other = $state(0);

	$effect(() => {
		if (count > 0) other = 1;
	});

	$effect(() => {
		if (count > 0) show = false;
	});

	$effect(() => {
		if (count > 0) other = 2;
	});
</script>

<button onclick={() => count++}>increment</button>

{#if show}
	<Child getOther={() => other} />
{/if}
