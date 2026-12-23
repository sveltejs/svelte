<script lang="ts">
	import Child from './Child.svelte';

	let count = $state(0);
	let outer = $state(true);
	let inner = $state(false);
	let other = $state(0);

	$effect(() => {
		if (count > 0) other = 1;
	});

	$effect(() => {
		if (count > 0) inner = true;
	});

	$effect(() => {
		if (count > 0) other = 2;
	});

	$effect(() => {
		if (count > 0) outer = false;
	});
</script>

<button onclick={() => count++}>increment</button>

{#if outer}
	<p>outer</p>
	{#if inner}
		<Child getOther={() => other} />
	{/if}
{/if}
