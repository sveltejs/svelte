<script lang="ts">
	import Child from './Child.svelte';

	let count = $state(0);
	let first = $state(true);
	let second = $state(true);
	let other = $state(0);
	let last = $state(0);

	$effect(() => {
		if (count > 0) other = last = 1;
	});

	$effect(() => {
		if (count > 0) first = false;
	});

	$effect(() => {
		if (count > 0) other = 2;
	});

	$effect(() => {
		if (count > 0) other = 3;
	});

	$effect(() => {
		if (count > 0) second = false;
	});

	$effect(() => {
		if (count > 0) other = last = 4;
	});
</script>

<button onclick={() => count++}>increment</button>

{#if first}
	<Child name="first" getOther={() => other} getLast={() => last} />
{/if}

{#if second}
	<Child name="second" getOther={() => other} getLast={() => last} />
{/if}
