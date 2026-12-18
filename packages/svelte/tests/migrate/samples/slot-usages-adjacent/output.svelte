<script>
	/**
	 * @typedef {Object} Props
	 * @property {import('svelte').Snippet} [children]
	 */

	/** @type {Props} */
	let { children } = $props();
</script>

<Component>{#snippet a()}
		<div>1</div>
	{/snippet}{#snippet b()}
		<div>2</div>
	{/snippet}</Component>

<Component>{#snippet a()}
		1
	{/snippet}{#snippet b()}
		2
	{/snippet}</Component>

<Component>{#snippet a()}
		<div>1</div>
	{/snippet}{#snippet b()}
		2
	{/snippet}</Component>

<Component>{#snippet a()}
		1
	{/snippet}{#snippet b()}
		<div>2</div>
	{/snippet}{#snippet c()}
		<div>3</div>
	{/snippet}</Component>

<Component>{#snippet a()}
		{@render children?.()}
	{/snippet}{#snippet b()}
		<div>2</div>
	{/snippet}</Component>

<Component>{#snippet a()}
		{#if children}{@render children()}{:else}1{/if}
	{/snippet}{#snippet b()}
		2
	{/snippet}</Component>
