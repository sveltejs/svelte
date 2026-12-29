<script>
	let visible = $state(false);

	function custom() {
		return {
			duration: 100,
			css: (/** @type {number} */ t) =>
				`background-image: url("data:image/png;base64,AAAA"); opacity: ${t};`
		};
	}
</script>

<button onclick={() => (visible = !visible)}>toggle</button>

{#if visible}
	<div transition:custom></div>
{/if}
