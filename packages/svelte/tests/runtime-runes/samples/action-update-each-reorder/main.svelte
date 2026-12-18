<script lang="ts">
	import { fromAction } from 'svelte/attachments';

	let items = $state([
		{ id: 3, name: 'Cherry' },
		{ id: 1, name: 'Apple' },
		{ id: 2, name: 'Banana' }
	]);

	$effect(() => {
		if (!items.every((item, i) => i === 0 || items[i - 1].name <= item.name)) {
			items = [...items].sort((a, b) => a.name.localeCompare(b.name));
		}
	});

	function inspectRows(node: HTMLUListElement) {
		return {
			update(next: typeof items) {
				console.log(next.map((item) => item.name).join(', '));
				console.log(Array.from(node.children, (row) => row.textContent).join(', '));
			}
		};
	}
</script>

<ul use:inspectRows={items}>
	{#each items as item (item.id)}
		<li>{item.name}</li>
	{/each}
</ul>

<ul {@attach fromAction(inspectRows, () => items)}>
	{#each items as item (item.id)}
		<li>{item.name}</li>
	{/each}
</ul>
