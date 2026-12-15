<script>
	/**
	 * @typedef {Object} Props
	 * @property {import('svelte').Snippet<[any]>} [row]
	 */

	/** @type {Props} */
	let { row } = $props();
	let items = $state([{ name: 'a' }]);
</script>

<!-- @migration-task: migrate this each block by hand, `name` is reassigned or bound, which runes mode does not allow -->
{#each items as { name }}
	<input bind:value={name} />
{/each}

<!-- @migration-task: migrate this each block by hand, `item` is reassigned or bound, which runes mode does not allow -->
{#each items.filter(Boolean) as item}
	<input bind:value={item} />
{/each}

<!-- @migration-task: migrate this each block by hand, `item` is reassigned or bound, which runes mode does not allow -->
{#each items as item}
	<button onclick={() => (item = { name: 'b' })}>{item.name}</button>
{/each}

<!-- @migration-task: migrate this each block by hand, `item` is reassigned or bound, which runes mode does not allow -->
{#each items as item}
	{@render row?.({ onclick: () => (item = { name: 'c' }), })}
{/each}