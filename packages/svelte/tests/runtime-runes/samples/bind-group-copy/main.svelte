<script lang="ts">
	class Selection {
		#items = $state(['a', 'later']);

		get items() {
			return this.#items;
		}

		set items(value: string[]) {
			this.#items = [...value];
		}
	}

	const selection = new Selection();
</script>

{#if !selection.items.includes('b')}
	<input type="checkbox" value="a" bind:group={selection.items} />
{/if}
<input type="checkbox" value="b" bind:group={selection.items} />
<input type="checkbox" value="c" bind:group={selection.items} />
<button onclick={() => selection.items = [...selection.items, 'd']}>Add D</button>
<output>{selection.items.join(',')}</output>
