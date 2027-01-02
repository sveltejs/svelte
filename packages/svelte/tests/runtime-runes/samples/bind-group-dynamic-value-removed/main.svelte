<script lang="ts">
	let selected = $state(['a']);
	let extra = $state<{ id: string } | null>({ id: 'a' });
</script>

{#if extra}
	<input
		type="checkbox"
		value={extra.id}
		oninput={() => (extra = null)}
		bind:group={selected}
	/>
{/if}
<input type="checkbox" value="b" bind:group={selected} />
<output>{selected.join(',')}</output>
