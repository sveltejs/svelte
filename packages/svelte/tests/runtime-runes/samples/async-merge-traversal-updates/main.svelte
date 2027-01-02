<script lang="ts">
	import { getAbortSignal } from 'svelte';
	import Child from './Child.svelte';

	let request = $state(0);
	let step = $state(0);
	let count = $state(0);
	let resolve: () => void;

	function load(id: number) {
		if (!id) return;
		const signal = getAbortSignal();
		return new Promise<void>((r) => {
			resolve = r;
			signal.addEventListener('abort', () => r());
		});
	}
</script>

<button onclick={() => (request++, step = 1)}>start</button>
<button onclick={() => (step = 2)}>show</button>
<button onclick={() => (request++, step = 2)}>restart and show</button>
<button onclick={() => resolve()}>finish</button>
<button onclick={() => (step = 0)}>reset</button>

{await load(request)}
<output>{count}</output>
{#if step === 2}<Child oncreate={() => count++} />{/if}
