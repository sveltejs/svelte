<script lang="ts">
	let waiting = $state(false);
	const values = $state([10, 20]);
	const gate = Promise.withResolvers<void>();
	const branch = $derived(values[waiting ? 1 : 0]);
	const expression = $derived(values[waiting ? 1 : 0]);
</script>

<button onclick={() => waiting = true}>wait</button>
<button onclick={() => values[0]++}>update</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if waiting}
	{await gate.promise}
	<span>{branch}</span>
	{await Promise.resolve(expression)}
{/if}
<output>{branch} {expression}</output>
