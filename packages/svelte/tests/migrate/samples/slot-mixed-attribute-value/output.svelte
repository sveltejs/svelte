<script>
	/**
	 * @typedef {Object} Props
	 * @property {import('svelte').Snippet<[any]>} [children]
	 */

	/** @type {Props} */
	let { children } = $props();
	let a = 3;
</script>

{@render children?.({ x: `${a ?? ''} items`, y: `total: ${(a + 1) ?? ''}\`${a ?? ''}`, })}
