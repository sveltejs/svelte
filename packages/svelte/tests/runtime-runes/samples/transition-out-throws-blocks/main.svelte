<script lang="ts">
	import Child from './Child.svelte';

	let key = $state(1);
	let promise = $state(Promise.resolve('a'));
	let items = $state<number[]>([]);
	let show_snippet = $state(true);
	let component = $state(Child);
	let multi = $state(true);

	function broken(_node: Element) {
		throw new Error('out failed');
	}

	function other(_node: Element) {
		throw new Error('second out failed');
	}
</script>

<button onclick={() => (key += 1)}>key</button>
<button onclick={() => (promise = Promise.resolve('b'))}>await</button>
<button onclick={() => (items = [1])}>fallback</button>
<button onclick={() => (show_snippet = false)}>snippet</button>
<button onclick={() => (component = null)}>component</button>
<button onclick={() => (multi = false)}>multi</button>

{#key key}
	<p out:broken>key {key}</p>
{/key}

{#await promise then value}
	<p out:broken>await {value}</p>
{/await}

{#each items as item}
	<p>{item}</p>
{:else}
	<p out:broken>empty</p>
{/each}

{#snippet block()}
	<p out:broken>snippet</p>
{/snippet}

{#if show_snippet}
	{@render block()}
{/if}

<svelte:component this={component} />

{#if multi}
	<p out:broken>multi a</p>
	<p out:other>multi b</p>
{/if}
