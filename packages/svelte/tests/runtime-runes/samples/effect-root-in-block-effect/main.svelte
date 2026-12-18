<script lang="ts">
	class Counter {
		count = $state(0);
		double = $derived(this.count * 2);
	}

	let counter: Counter | undefined;
	const seen: number[] = [];
	let effect_log = $state('');
	let cleanup: (() => void) | undefined;

	function get_counter(_n: number) {
		if (!counter) {
			cleanup = $effect.root(() => {
				const c = (counter = new Counter());

				$effect(() => {
					seen.push(c.count);
					effect_log = seen.join(',');
				});
			});
		}

		return counter ?? new Counter();
	}

	$effect(() => {
		return () => cleanup?.();
	});

	let n = $state(0);
</script>

<button id="rerun" onclick={() => n++}>rerun</button>
<button id="inc" onclick={() => counter && counter.count++}>inc</button>

<output>
	{#await get_counter(n) then c}
		<p>{c.double}:{effect_log}</p>
	{/await}
</output>
