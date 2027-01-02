<script lang="ts">
	let selected = $state(['b', 'a']);
	let visible = $state(true);

	function clear() {
		selected.length = 0;
		visible = false;
	}
</script>

<input type="checkbox" value="b" bind:group={selected} />
{#if visible}
	<input type="checkbox" value="a" bind:group={selected} />
	<input type="checkbox" value="a" bind:group={selected} />
{/if}
<input type="checkbox" value="c" bind:group={selected} />
<button onclick={clear}>Clear</button>
<button onclick={() => selected.push('a')}>Preselect A</button>
<button onclick={() => visible = !visible}>Toggle A</button>
<button onclick={() => selected[1] = 'd'}>Replace A</button>
<button onclick={() => selected[1] = 'a'}>Restore A</button>
<output>{selected.join(',')}</output>
