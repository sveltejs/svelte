<script lang="ts">
	import { untrack } from 'svelte';

	let waiting = $state(false);
	let show = $state(false);
	const gate = Promise.withResolvers<void>();
	let x = $state(10);
	let y = $state(20);
	const selected = $derived(waiting ? y : x);
	const direct = $derived(waiting ? y : x);
	const cached = $derived(waiting ? y : x);
	const outer = $derived(cached);
	const observed = $derived(waiting ? y : x);

	$effect(() => {
		if (show) console.log(observed);
	});

	function peek() {
		console.log(selected, direct, cached, observed);
		y++;
		console.log(selected, direct, cached, observed);
	}
</script>

<button onclick={() => waiting = true}>wait</button>
<button onclick={() => show = true}>show</button>
<button onclick={peek}>peek</button>
<button onclick={() => x++}>update</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if waiting}{await gate.promise}{/if}
{#if y > 20}{await gate.promise}{/if}
{#if show && untrack(() => selected + outer) > 0}
	<output>{selected} {direct} {outer}</output>
{/if}
