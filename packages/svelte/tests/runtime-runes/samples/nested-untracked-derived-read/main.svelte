<script lang="ts">
	let a = $state(0);
	let b = $state(0);
	let sum = $state(0);
	const inner = $derived(b * 2);

	$effect(() => {
		const first = a;
		const cleanup = $effect.root(() => () => {
			inner;
		});
		cleanup();

		sum = first + a + b;
	});

	let hidden = $state(false);
	let count = $state(3);
	const list = $derived(hidden ? [2, 3] : [1, 2, 3]);
	const shown = $derived(list.slice(-count));

	$effect(() => {
		count = list.length;
	});
</script>

<button onclick={() => a++}>a</button>
<button onclick={() => b++}>b</button>
<button onclick={() => (hidden = !hidden)}>toggle</button>

<output>{sum}</output>
<output>
	{#each shown as item (item)}
		<span {@attach () => () => list}>{item}</span>
	{/each}
</output>
