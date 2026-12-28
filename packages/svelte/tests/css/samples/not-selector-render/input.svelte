<script>
	let { alternate = false } = $props();
</script>

{#snippet separator()}
	<i>separator</i>
{/snippet}

{#snippet divider()}
	<b>divider</b>
{/snippet}

<h2>heading</h2>
{@render (alternate ? divider : separator)()}
{@render separator()}
<p>after both</p>

<section>{@render separator()}</section>
<p>after section</p>

<h4>earlier</h4>
{@render separator()}
{@render separator()}
<small>after</small>

<style>
	p:not(
		:global(h2:not([class])) ~ p,
		h2 + i + p,
		:global(h3) + i + p,
		section:has(:is(h2 + i, :global(h2) + i)) + p
	) {
		color: red;
	}
	small:not(h4 + :global(i) ~ :global(small)) {
		color: red;
	}
</style>
