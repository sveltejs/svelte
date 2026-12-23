<script lang="ts">
	import Row from './Row.svelte';

	let rows: number[] = $state([]);
</script>

<button onclick={() => (rows = Array.from({ length: 200 }, (_, i) => i))}>200</button>
<button onclick={() => (rows = Array.from({ length: 400 }, (_, i) => i))}>400</button>
<button onclick={() => (rows = [])}>clear</button>

{#each rows as row (row)}
	<Row />
{/each}
