<script lang="ts">
	let count = $state(0);
	let show = $state(true);

	function hide() {
		if (count) show = false;
	}

	function reveal() {
		if (count) show = true;
	}

	$effect(() => console.log('parent', count));
</script>

<button onclick={() => count++} {@attach hide} {@attach reveal}>toggle</button>

{#if show}
	<div {@attach () => console.log('child', count)}></div>
{/if}
