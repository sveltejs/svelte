{#snippet item()}
	<i>nested</i>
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
<small>label</small>

<hr />
<span>separator</span>
<em class="active">emphasis</em>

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
	small:not(:global(h3:not([class])) + small, h4 + h3 + small) {
		color: red;
	}
	em:not(hr + :global(span:not([class])) + :global(.active)) {
		color: red;
	}
</style>
