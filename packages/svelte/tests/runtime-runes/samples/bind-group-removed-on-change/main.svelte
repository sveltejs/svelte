<script lang="ts">
	let selected = $state(['a', 'later']);
</script>

{#if !selected.includes('b')}
	<input type="checkbox" value="a" bind:group={selected} />
{/if}
<input type="checkbox" value="b" bind:group={selected} />
<input type="checkbox" value="c" bind:group={selected} />
<output>{selected.join(',')}</output>
