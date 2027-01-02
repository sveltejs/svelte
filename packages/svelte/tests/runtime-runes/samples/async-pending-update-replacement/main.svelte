<script lang="ts">
	let original = $state({ text: 'a' });
	let items = $state<{ text: string }[]>([]);

	function wait(value: string) {
		console.log(value);
		return value === 'bx' ? value : new Promise<string>(() => {});
	}
</script>

<button onclick={() => items.push(original)}>send</button>
<button onclick={() => (items[0] = { text: 'b' })}>replace</button>
<button onclick={() => (original.text += 'x')}>edit original</button>
<button onclick={() => (items[0].text += 'x')}>edit</button>

<output>
	{#each items as item}
		<p>{item.text} {await wait(item.text)}</p>
	{/each}
</output>
