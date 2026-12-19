<script lang="ts">
	import { fork } from 'svelte';

	let id = $state(0);
	let waiting = $state(false);
	const values = $state([10, 20, 30]);
	const gate = Promise.withResolvers<void>();
	const selected = $derived(values[waiting ? 2 : id]);
</script>

<button onclick={() => waiting = true}>wait</button>
<button onclick={() => fork(() => id = 1).commit()}>commit</button>
<button onclick={() => console.log(selected)}>peek</button>
<button onclick={() => values[1]++}>change</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if waiting}{await gate.promise}{/if}
<output>{selected}</output>
