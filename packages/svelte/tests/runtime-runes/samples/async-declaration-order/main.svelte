<script lang="ts">
	const load = async (id: number) => id;
</script>

{#if true}
	{const nested = await load(id)}
	<p>{nested}</p>
{/if}

{const get_id = () => id}
{const id = await load(1)}
{const result = await load(get_id())}
<p>{result}</p>

<div>
	{let current = 0}
	{const saved = current = await load(2)}
	{const next = await load(current)}
	<p>{saved} {next}</p>
</div>
