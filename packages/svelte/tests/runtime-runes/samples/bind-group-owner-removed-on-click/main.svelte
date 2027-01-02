<script lang="ts">
	let selected = $state<string[]>([]);
	let show = $state(true);
</script>

{#if show}
	<label><input type="checkbox" value="extra" bind:group={selected} /> Extra</label>
{/if}
<label>
	<input type="checkbox" value="basic" onclick={() => (show = false)} bind:group={selected} />
	Basic only
</label>
<button onclick={() => (selected.length = 0)}>Clear</button>
<button onclick={() => selected.push('extra')}>Preselect Extra</button>
<output>{selected.join(',')}</output>
