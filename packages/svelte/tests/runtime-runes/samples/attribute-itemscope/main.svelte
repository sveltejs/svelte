<script lang="ts">
	const defaults = { itemScope: true };
	let itemScope = $state(false);
</script>

<button onclick={() => itemScope = !itemScope}>toggle</button>
<div itemscope={itemScope}></div>
<svelte:element this={'div'} {...(itemScope ? {} : defaults)} />
<custom-element {itemScope}></custom-element>
<custom-element {...{ itemScope: !itemScope }}></custom-element>
<article {...{ itemscope: true }} {itemScope}></article>
<product-card {...defaults} {itemScope}></product-card>
<article {...{ itemScope: !itemScope }} itemscope></article>
<article {...{ itemscope: true }} {...{ itemScope: false }} itemscope></article>
<!-- svelte-ignore a11y_autofocus -->
<svg itemscope={itemScope} autofocus={false}></svg>
<svelte:element this={itemScope ? 'div' : 'svg'} itemscope={itemScope} />
<svelte:element this={'svg'} {...{ itemscope: itemScope, autofocus: false }} />
