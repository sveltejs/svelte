<script lang="ts">
	let list = $state([0, 1]);
	let extra = $state(false);
	let label = $state('a');
	let gated = $state(false);

	// the pending update adds item 2 through `extra`, the later updates only write `list`:
	// they share the each block, but no source
	const items = $derived([...new Set(extra ? [...list, 2] : list)]);

	const queued: Array<() => void> = [];

	function gate() {
		return new Promise<string>((resolve) => queued.push(() => resolve('done')));
	}
</script>

<!-- an ordinary (non-fork) update that stays pending because of the `await` below -->
<button onclick={() => { extra = true; label = 'b'; gated = true; }}>pending update</button>
<button onclick={() => (list = [1, 0])}>reorder</button>
<button onclick={() => (list = [1, 0, 2])}>add 2</button>
<button onclick={() => queued.shift()?.()}>resolve</button>

<output>{#each items as x (x)}<p>{x}{label}</p>{/each}</output>

{#if gated}<i>{await gate()}</i>{/if}
