<script lang="ts">
	import Child from './Child.svelte';

	let clicked = $state(false);
	let key = $state(0);
	let length = $state(1);

	function load(value: number) {
		return new Promise<number>((fulfil) => setTimeout(() => fulfil(value), value * 2));
	}

	$effect(() => {
		if (clicked) key = 1;
	});
</script>

<button onclick={() => (clicked = true)}>click</button>

<output>
	{#key key}
		<Child ondestroy={() => (length = 2)} />
	{/key}

	{#each { length }, i (i)}
		<i
			{@attach () => {
				console.log(length);
				length = 1;
			}}>{i}</i
		>
	{/each}

	{await load(length)}
</output>
