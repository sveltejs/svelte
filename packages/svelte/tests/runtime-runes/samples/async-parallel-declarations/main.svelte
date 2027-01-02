<script lang="ts">
	const log: string[] = [];

	async function load(n: number) {
		log.push(`start ${n}`);
		await Promise.resolve();
		log.push(`end ${n}`);
		return n;
	}
</script>

{#if true}
	{const a = $derived(await load(1))}
	{@const b = await load(2)}
	{@const { first = a } = {}}
	{const c = $derived(await load(first + b))}
	<p>{`${c}: ${log.join(', ')}`}</p>
{/if}
