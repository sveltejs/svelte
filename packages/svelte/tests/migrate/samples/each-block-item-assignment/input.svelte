<script>
	import Row from './Row.svelte';

	export let rows = [];

	let items = ['a', 'b'];
	let numbers = [1, 2];
	let todos = [{ done: false }];
</script>

{#each items as item}
	<input bind:value={item} />
{/each}

{#each items as item, index (item)}
	<input bind:value={item} />
	<p>{index}</p>
{/each}

{#each numbers as number}
	<button onclick={() => number += 1}>{number}</button>
	<button onclick={() => (number = 0)}>reset</button>
{/each}

{#each todos as todo}
	<input type="checkbox" bind:checked={todo.done} />
{/each}

{#each items as item}
	{#each numbers as number}
		<input bind:value={item} />
		<input bind:value={number} />
	{/each}
{/each}

{#each rows as row}
	<Row bind:row />
{/each}

{#each numbers as number}
	<button onclick={() => {
		number *= 2;
		console.log({ number });
	}}>{number}</button>
{/each}

{#each items as item}
	<input bind:value={item} oninput={() => console.log(item)} />
	<button onclick={() => {
		const reset = () => (item = '');
		reset();
		console.log(item);
	}}>{item}</button>
{/each}
