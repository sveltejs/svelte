<script lang="ts">
	let value = $state(-1);

	function render(n: number) {
		return n || new Promise<number>(() => {});
	}
</script>

<button onclick={() => value++}>increment</button>

<output>
	{#if value >= 0}
		{@const result = await render(value)}
		<p>{value} {result}</p>
	{/if}
	{#if value >= 0}
		<p>
			{const result = $derived(await render(value))}
			{value} {result}
		</p>
	{/if}
</output>
