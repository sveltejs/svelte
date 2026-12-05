<script lang="ts">
	let step = $state(0);
	let key = $state(0);
	let visible = $state(true);

	function fade() {
		return { duration: 100, tick: () => {} };
	}

	// Prepare new branches, then deselect their ancestor before they commit.
	$effect(() => {
		key = step;
	});
	$effect(() => {
		if (step) visible = false;
	});
</script>

<button onclick={() => step++}>hide</button>
<button onclick={() => (visible = true)}>revive</button>
<output>
	{#if visible}
		<div out:fade>
			{#key key}
				<p>{key}</p>
			{/key}
			{#if key % 2}
				<span>odd</span>
			{:else}
				<span>even</span>
			{/if}
		</div>
	{/if}
</output>
