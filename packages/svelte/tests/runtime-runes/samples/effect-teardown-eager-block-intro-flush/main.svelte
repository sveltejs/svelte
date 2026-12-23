<script lang="ts">
	import { flushSync } from 'svelte';
	import Child from './Child.svelte';

	const enter = () => ({ duration: 0 });
	const leave = () => ({ duration: 100 });

	let count = $state(0);
	let other = $state(0);
	let first = $state(true);
	let a = $state(false);
	let b = $state(true);
	const cond = $derived([a, b].includes(true));

	$effect(() => {
		if (count > 0) other = 1;
	});

	$effect(() => {
		if (count > 0) first = true;
	});

	$effect(() => {
		if (count > 0) a = true;
	});

	$effect(() => {
		if (count > 0) other = 2;
	});

	function onintrostart() {
		b = false;
		flushSync();
	}
</script>

<button onclick={() => (first = false)}>hide</button>
<button onclick={() => count++}>increment</button>

{#if first}
	<i in:enter out:leave {onintrostart}>x</i>
{/if}

{#if cond}
	<p>true</p>
{:else}
	<Child read={() => `other=${other}`} />
{/if}
