<script lang="ts">
	let change = $state(false);
	let inner = $state(false);
	let hide = $state(false);

	// Queue the inner block's update before deselecting its parent.
	$effect(() => {
		inner = change;
	});
	$effect(() => {
		hide = change;
	});

	function fade() {
		return { duration: 100, tick: () => {} };
	}
</script>

<button onclick={() => (change = true)}>change</button>
<button onclick={() => (hide = false)}>revive</button>

<output>
	{#if !hide}
		<div out:fade>
			{#if inner}new{:else}old{/if}
		</div>
	{/if}
</output>
