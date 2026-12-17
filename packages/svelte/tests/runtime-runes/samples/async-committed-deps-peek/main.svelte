<script lang="ts">
	let waiting = $state(false);
	const values = $state([10, 20]);
	const gate = Promise.withResolvers<void>();
	const selected = $derived(values[waiting ? 1 : 0]);
</script>

<button onclick={() => waiting = true}>wait</button>
<button onclick={() => console.log(selected)}>peek</button>
<button onclick={() => values[0]++}>update</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if waiting}{await gate.promise}{/if}
<output>{selected}</output>
