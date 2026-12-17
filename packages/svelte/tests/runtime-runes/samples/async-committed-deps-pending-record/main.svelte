<script lang="ts">
	let hold = $state(false);
	let loading = $state(false);
	let peek = $state(false);
	const gate = Promise.withResolvers<void>();
	const idx = $derived(hold ? 2 : loading ? 1 : 0);
	const values = $state([10, 20, 30]);
	const selected = $derived({ n: values[idx] });

	function load(s: { n: number }) {
		console.log(s.n);
		return gate.promise;
	}
</script>

<button onclick={() => hold = true}>hold</button>
<button onclick={() => loading = true}>load</button>
<button onclick={() => peek = true}>peek</button>
<button onclick={() => gate.resolve()}>resolve</button>
{#if hold}{await gate.promise}{/if}
{#if loading}{await load(selected)}{/if}
{#if peek}<p>{selected.n}</p>{/if}
<output>{selected.n}</output>
