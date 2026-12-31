<script>
	/**
	 * @typedef {Object} Props
	 * @property {import('svelte').Snippet} [children]
	 */

	/** @type {Props} */
	let { children } = $props();
</script>

<style>
	div:has(:global(span)) { color: red; }
</style>
{@render children?.()}
