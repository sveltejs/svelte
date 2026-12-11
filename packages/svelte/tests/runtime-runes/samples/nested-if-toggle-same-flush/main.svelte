<script lang="ts">
	let req = $state(0);
	let outer = $state(true);
	let inner = $state(true);
	let items = $state(['a', 'b']);
	let tick_val = $state(0);
	let clicks = $state(0);

	$effect(() => {
		if (req > 0) {
			inner = false;
			items = ['b'];
		}
	});
	$effect(() => {
		if (req > 0) outer = false;
	});
	$effect(() => {
		if (req > 0) {
			inner = true;
			items = ['a', 'b'];
		}
	});
	$effect(() => {
		if (req > 0) {
			outer = true;
			// Same-flush update to verify re-selected branches are unskipped in this flush too
			tick_val = req;
		}
	});
</script>

<button id="toggle" onclick={() => (req += 1)}>toggle</button>
<button id="tick" onclick={() => (tick_val += 1)}>tick</button>

<output>
	{#if outer}
		<div>
			{#if inner}
				<button id="panel" data-inner={String(inner)} onclick={() => (clicks += 1)}>
					{tick_val}:{clicks}
				</button>
			{/if}
			<ul>
				{#each items as item (item)}
					<li>{item}:{tick_val}</li>
				{/each}
			</ul>
		</div>
	{/if}
</output>
