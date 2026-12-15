<script>
	import Row from './Row.svelte';

	let { rows = $bindable([]) } = $props();

	let items = $state(['a', 'b']);
	let numbers = $state([1, 2]);
	let todos = $state([{ done: false }]);
</script>

{#each items as item, i}
	<input bind:value={items[i]} />
{/each}

{#each items as item, index (item)}
	<input bind:value={items[index]} />
	<p>{index}</p>
{/each}

{#each numbers as number, i_1}
	<button onclick={() => numbers[i_1] += 1}>{number}</button>
	<button onclick={() => (numbers[i_1] = 0)}>reset</button>
{/each}

{#each todos as todo}
	<input type="checkbox" bind:checked={todo.done} />
{/each}

{#each items as item, i_2}
	{#each numbers as number, i_3}
		<input bind:value={items[i_2]} />
		<input bind:value={numbers[i_3]} />
	{/each}
{/each}

{#each rows as row, i_4}
	<Row bind:row={rows[i_4]} />
{/each}

{#each numbers as number, i_5}
	<button onclick={() => {
		numbers[i_5] *= 2;
		console.log({ number: numbers[i_5] });
	}}>{number}</button>
{/each}

{#each items as item, i_6}
	<input bind:value={items[i_6]} oninput={() => console.log(items[i_6])} />
	<button onclick={() => {
		const reset = () => (items[i_6] = '');
		reset();
		console.log(items[i_6]);
	}}>{item}</button>
{/each}
