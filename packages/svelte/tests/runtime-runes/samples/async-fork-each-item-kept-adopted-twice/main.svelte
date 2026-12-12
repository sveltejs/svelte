<script lang="ts">
	import { fork } from 'svelte';

	let list = $state([0, 1]);
	let a = $state(false);
	let c = $state(false);
	let d = $state(false);
	let label = $state('real');
	let f: ReturnType<typeof fork>;

	// each update adds item 2 through its own source, so that they only share the each block
	const items = $derived([...new Set(a || c || d ? [...list, 2] : list)]);

	let resolve: () => void;

	function gate() {
		return new Promise<string>((r) => (resolve = () => r('done')));
	}
</script>

<button onclick={() => (f = fork(() => { a = true; label = 'A'; }))}>fork</button>
<button onclick={() => (list = [1, 0])}>reorder</button>
<button onclick={() => (c = true)}>adopt</button>
<button onclick={() => { d = true; label = 'D'; }}>adopt with label</button>
<button onclick={() => (list = [0, 1])}>reorder again</button>
<button onclick={() => resolve()}>resolve</button>
<button onclick={() => f.discard()}>discard</button>

<output>{#each items as x (x)}<p>{x}{label}</p>{/each}</output>

{#if c}<i>{await gate()}</i>{/if}
{#if d}<i>{await new Promise(() => {})}</i>{/if}
