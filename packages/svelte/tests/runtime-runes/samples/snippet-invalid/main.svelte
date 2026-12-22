<script>
	let show = $state(false);
</script>

{#snippet foo()}
	Test
{/snippet}

{#if show}
	{@render foo.call()}
{/if}

<button onclick={() => show = !show}>change</button>
