<script lang="ts">
	let waiting = $state(false);
	let id = $state(0);
	let other = $state(false);
	const gate = Promise.withResolvers<void>();
	const values = $state([10, 20, 30]);
	const index = $derived(waiting ? 2 : id);
	const selected = $derived(values[index]);

	$effect.pre(() => {
		if (id) other = true;
	});
</script>

<button onclick={() => { waiting = true; console.log(selected); }}>wait</button>
<button onclick={() => id = 1}>switch</button>
<button onclick={() => { values[2]++; console.log(selected); }}>peek</button>
<button onclick={() => values[1]++}>update</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if waiting}{await gate.promise}{/if}
{#if values[2] > 30}{await gate.promise}{/if}
<output>{selected}</output>
