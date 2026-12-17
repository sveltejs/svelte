<script lang="ts">
	let waiting = $state(false);
	let show = $state(false);
	const gate = Promise.withResolvers<void>();
	let x = $state(10);
	let y = $state(20);
	const selected = $derived(waiting ? y : x);
	const observed = $derived(waiting ? y : x);

	$effect(() => {
		if (show) console.log(observed);
	});

	function peek() {
		console.log(selected, observed);
		y++;
		console.log(selected, observed);
	}
</script>

<button onclick={() => waiting = true}>wait</button>
<button onclick={() => show = true}>show</button>
<button onclick={peek}>peek</button>
<button onclick={() => x++}>update</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if waiting}{await gate.promise}{/if}
{#if y > 20}{await gate.promise}{/if}
{#if show}<output>{selected}</output>{/if}
