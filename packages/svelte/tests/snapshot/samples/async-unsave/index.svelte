<script>
	let fn = await Promise.resolve(() => Promise.resolve('hello'));
	const obj = Promise.resolve({ b: 2 });
</script>

<p>{await fn()}</p>

{#if true}
	{@const a = (await 1) + 2}
	{@const { b = 1 } = await obj}
	{const c = $derived((await 1) + 2), d = await 3}
	{const e = (await 1) + 2}

	<p>{a} {b} {c} {d} {e}</p>
{/if}
