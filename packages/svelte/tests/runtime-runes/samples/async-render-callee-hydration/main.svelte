<script>
	let block = $derived({ layout: 'a', text: 'hello' });
	let layout = $derived(block.layout);
	let data = $derived(await Promise.resolve(block.text));
</script>

{#snippet a()}<p>{data}</p>{/snippet}
{#snippet b()}<div>{data}</div>{/snippet}

{@render { a, b }[layout]()}
{@render { a, b }[await Promise.resolve('b')]()}
