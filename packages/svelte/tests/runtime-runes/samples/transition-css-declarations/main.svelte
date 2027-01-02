<script>
	let visible = $state(false);

	function custom() {
		return {
			duration: 100,
			css: (/** @type {number} */ t) =>
				`; background-image: url(https://example.com/a.png);; opacity: ${t};`
		};
	}
</script>

<button onclick={() => (visible = !visible)}>toggle</button>

{#if visible}
	<div transition:custom></div>
{/if}
