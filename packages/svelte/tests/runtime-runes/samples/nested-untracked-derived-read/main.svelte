<script lang="ts">
	import { untrack } from 'svelte';

	let a = $state(0);
	let b = $state(0);
	const inner = $derived(b * 2);
	let untracked_sum = $state(0);

	$effect(() => {
		const first = a;
		const cleanup = $effect.root(() => () => {
			inner;
		});
		cleanup();
		untracked_sum = first + a + b;
	});

	let c = $state(0);
	const throwing = $derived.by(() => {
		const value = c;
		if (value >= 0) throw new Error('boom');
		return value;
	});
	let throwing_value = $state(0);

	$effect(() => {
		try {
			untrack(() => throwing);
		} catch {}
		throwing_value = c;
	});

	let x = $state(0);
	let y = $state(0);
	let run_block_teardown = $state(false);
	const block_inner = $derived(y);

	let z = $state(0);
	$effect(() => {
		if (x === 1) {
			run_block_teardown = false;
			z = 1;
		}
	});

	function show_block() {
		const first = x;
		if (run_block_teardown) {
			const cleanup = $effect.root(() => () => {
				block_inner;
			});
			cleanup();
		}
		return first + x + z >= 0;
	}
</script>

<button onclick={() => a++}>a</button>
<button onclick={() => b++}>b</button>
<button onclick={() => c++}>c</button>
<button
	onclick={() => {
		run_block_teardown = true;
		x = 1;
	}}>trigger block</button
>
<button onclick={() => (x = -2)}>hide block</button>

<output>
	<p>{untracked_sum}</p>
	<p>{throwing_value}</p>
	<p>{#if show_block()}visible{:else}hidden{/if}</p>
</output>
