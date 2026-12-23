<script module lang="ts">
	const data = $state.deep({ n: 1 });
	const doubled = $derived.deep({ n: data.n * 2 });
	const tripled = $derived.deep.by(() => ({ n: data.n * 3 }));
</script>

<script lang="ts">
	import { writable } from 'svelte/store';

	const state = writable(3);
	const derived = { data };
</script>

<output>{derived.data.n} {doubled.n} {tripled.n} {$state}</output>
