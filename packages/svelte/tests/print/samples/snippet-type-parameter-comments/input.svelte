<script lang="ts">
	let value = 1;
</script>

{#snippet row<T /* row type */>(item: T)}
	{item}
{/snippet}

{#snippet empty<T /* unused */>()}
	{value}
{/snippet}
