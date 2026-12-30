<script lang="ts">
	import { fork } from 'svelte';

	let list = $state([0, 1]);
	let extra = $state(false);
	let label = $state('real');
	let f: ReturnType<typeof fork>;

	const items = $derived([...new Set(extra ? [...list, 2] : list)]);
</script>

<button onclick={() => (f = fork(() => { extra = true; label = 'fork'; }))}>fork</button>
<button onclick={() => (list = [1, 0])}>reorder</button>
<button onclick={() => (list = [1, 0, 2])}>add 2</button>
<button onclick={() => f.discard()}>discard</button>

<output>{#each items as x (x)}<p>{x}{label}</p>{/each}</output>
