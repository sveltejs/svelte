<script lang="ts">
	let count = $state(0);
</script>

<button onclick={() => count++}>Increment</button>

{#if true}
	{$inspect(value, doubled).with((type, ...values) => console.log(type, ...values))}
	{@const value = count}
	{@const { doubled } = { doubled: count * 2 }}
	<output>{value} {doubled}</output>
{/if}
