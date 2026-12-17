<script lang="ts">
	import { getAbortSignal } from 'svelte';

	let unrelated = $state(false);
	const other = Promise.withResolvers<void>();
	let waiting = $state(false);
	const gate = Promise.withResolvers<void>();
	const initial = $derived.by(() => {
		getAbortSignal().addEventListener('abort', () => console.log('disconnected'));
		return 10;
	});
	const inner = $derived(waiting ? 20 : initial);
	const selected = $derived(inner);
</script>

<button onclick={() => unrelated = true}>start unrelated work</button>
<button onclick={() => waiting = true}>wait</button>
<button onclick={() => console.log(selected)}>peek</button>
<button onclick={() => gate.resolve()}>resolve</button>
<button onclick={() => other.resolve()}>finish unrelated work</button>
{#if unrelated}{await other.promise}{/if}
{#if waiting}{await gate.promise}{/if}
<output>{selected}</output>
