{#snippet icon()}
	<i>icon</i>
{/snippet}

{#snippet show(content)}
	{@render content()}
{/snippet}

{#snippet row()}
	{@render show(icon)}
	<h2>second</h2>
	{@render show(icon)}
{/snippet}

<section>
	{@render show(icon)}
	<h2>first</h2>
	{@render show(icon)}
</section>
<p>after first</p>

<section>{@render show(row)}</section>
<p>after second</p>

<style>
	p:not(section:has(:is(h2 + i)) + p) {
		color: red;
	}
</style>
