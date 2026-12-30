<script>
	let fn = await Promise.resolve(() => Promise.resolve('hello'));
	const obj = Promise.resolve({ b: 2 });
</script>

<p>{await fn()}</p>
<div style:color="{(await obj).b} {await 3}"></div>

<!-- svelte-ignore const_tag_deprecated -->
{#if true}
	{@const a = (await 1) + 2}
	{@const { b = 1 } = await obj}
	{const c = $derived((await 1) + 2)}
	{const d = $derived((await 1) + 2), e = await 3}
	{const f = (await 1) + 2}

	<p>{a} {b} {c} {d} {e} {f}</p>
{/if}
