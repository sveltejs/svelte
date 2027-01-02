<script lang="ts">
	const a = { name: 'a' };
	const b = { name: 'b' };
	const c = { name: 'c' };
	let selected = $state([c]);
	let expanded = $state(false);
</script>

<input type="checkbox" value={a} bind:group={selected} />
<input type="checkbox" value={b} bind:group={selected} />
{#if expanded}
	<input type="checkbox" value={c} bind:group={selected} />
{/if}
<button onclick={() => expanded = true}>Load more</button>
<output>{selected.map(item => item.name).join(',')}</output>
