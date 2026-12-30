<script lang="ts">
	import { getAbortSignal, getContext, onMount, setContext } from 'svelte';

	let { label }: { label: string } = $props();

	console.log(getContext('label'));
	setContext('label', label);

	$effect.pre(() => {
		const signal = getAbortSignal();
		return () => console.log(signal.aborted);
	});

	onMount(() => console.log('mount'));
	$effect(() => console.log('effect'));
</script>

<svelte:head>
	<meta name="child" content="" />
</svelte:head>

<span>{label}</span>
<input />
{#if true}
	<p>after</p>
{/if}
