{#snippet item()}
	<i>nested</i>
{/snippet}

{#snippet separator()}
	{@html '<br /><hr />'}
{/snippet}

<h2>heading</h2>
<p>first</p>
<p>second</p>

<div class="divider"></div>
<b>after</b>

<section>
	{@render item()}
</section>

<h3>global sibling</h3>
<small>first</small>
<small class="active">second</small>

<h5>local sibling</h5>
<h6>heading</h6>
<strong>label</strong>

<hr />
<span>separator</span>
<em class="active">emphasis</em>

<kbd>unrelated</kbd>
{@render separator()}
<kbd>before html</kbd>
{@render separator()}
<span>after html</span>
<mark>label</mark>
<aside><u>child</u></aside>
<output>first</output>
<output>second</output>

<style>
	p:not(h2 + p) {
		color: green;
	}
	b:not(.divider ~ b) {
		color: red;
	}
	i:not(section > i) {
		color: red;
	}
	small:not(
		:global(h3:not([class])) + small,
		h4 + h3 + small,
		h4 + :is(h3) + small,
		:where(h4 + h3, :global(h4) + h3) + small,
		:is(:global(h4), .absent) + h3 + small,
		:is(h3:first-child, h3:last-child, h3:only-child) + small,
		:is(h3:not(section + h3)) + small
	) {
		color: red;
	}
	small:not(:is(h3) + small).active {
		color: green;
	}
	strong:not(:is(:global(h4), h5 + h6) + strong) {
		color: red;
	}
	em:not(hr + :global(span:not([class])) + :global(.active)) {
		color: red;
	}
	mark:not(
		:global(hr) + span + mark,
		kbd + :global(br) + :global(hr) + :global(span) + :global(mark)
	) {
		color: red;
	}
	output:not(:is(mark + :global(aside):has(u), :global(nav)) + output) {
		color: red;
	}
</style>
