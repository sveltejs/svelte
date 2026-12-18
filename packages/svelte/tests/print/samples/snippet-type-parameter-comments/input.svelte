{#snippet row   <T /* row type */> (item: T)}
	{item}
{/snippet}

<script lang="ts">
	let value = 1;
	const keys = ['key'] as const;
</script>

{#snippet empty<T /* unused */ /* also unused */>()}
	{value}
{/snippet}

{#snippet literal<T extends '/* not a comment */'>(/* keep */ item: T)}
	{item}
{/snippet}

{#snippet computed<T extends { [keys[value! / 2]]: number } /* computed */>(item: T)}
	{item}
{/snippet}
