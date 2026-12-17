<script lang="ts">
	import { fork, getAbortSignal, type Fork } from 'svelte';

	let pending: Fork;
	let request = $state<Promise<string> | null>(null);
	let later = $state<Promise<string> | null>(null);
	let id = $state(0);
	const gate = Promise.withResolvers<void>();

	function load(id: number, signal: AbortSignal) {
		signal.onabort = () => console.log(`abort ${id}`);
		return gate.promise.then(() => signal.aborted ? 'aborted' : 'ok');
	}

	const data = $derived(load(id, getAbortSignal()));
	const more = $derived(load(id, getAbortSignal()));
	let include = $state(true);
	const preview = $derived(id ? [include && data, more] : null);

	function speculate() {
		pending = fork(() => {
			id = 1;
			void preview;
			// Drop one speculative edge before discard, the other on discard.
			include = false;
		});
	}
</script>

<button onclick={() => request = data}>start</button>
<button onclick={speculate}>preview</button>
<button onclick={() => later = more}>start later</button>
<button onclick={() => pending.discard()}>discard</button>
<button onclick={() => gate.resolve()}>resolve</button>
<output>
	{#if request}{await request}{/if}
	{#if later}{await later}{/if}
</output>
{#if preview}<i>preview</i>{/if}
