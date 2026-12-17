<script lang="ts">
	let waiting = $state(false);
	let id = $state(0);
	const values = $state([10, 20, 30]);
	const gate = Promise.withResolvers<void>();
	const selected = $derived(values[waiting ? 2 : id]);
</script>

<button onclick={() => waiting = true}>wait</button>
<button onclick={() => console.log(selected)}>peek</button>
<button onclick={() => id = 1}>switch</button>
<button onclick={() => values[2]++}>update pending</button>
<button onclick={() => values[1]++}>update displayed</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if waiting}{await gate.promise}{/if}
<output>{selected}</output>
