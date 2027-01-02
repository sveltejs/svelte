<script lang="ts">
	let show = $state(true);
	let items: number[] = $state([1]);
	let text = $state('old');
	let after: number[] = [];

	function update(during: number[], final: number[]) {
		show = false;
		items = during;
		after = final;
		text = 'new';
	}

	function reset(initial: number[]) {
		show = true;
		items = initial;
		text = 'old';
	}
</script>

<button onclick={() => reset([1])}>reset</button>
<button onclick={() => update([], [1])}>keep item</button>
<button onclick={() => update([2], [3])}>new item</button>
<button onclick={() => reset([])}>reset empty</button>
<button onclick={() => update([1], [])}>keep fallback</button>

<output>
	{#if show}
		<s {@attach () => () => (items = after)}></s>
	{/if}

	{#each items as item (item)}
		<p>{item} {text}</p>
	{:else}
		<p>empty {text}</p>
	{/each}
</output>
