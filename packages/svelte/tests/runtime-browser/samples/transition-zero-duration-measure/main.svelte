<script>
	let visible = $state(true);

	// like `slide` with a zero duration: the outro's final styles collapse the element
	function collapse(node, { duration = 0 } = {}) {
		return {
			duration,
			css: (t) => `overflow: hidden; height: ${t * node.offsetHeight}px`
		};
	}

	// a timed outro that records where its element is when the transition
	// function is called
	function measure(node, { duration = 100 } = {}) {
		window.__measured_top = node.getBoundingClientRect().top;
		return {
			duration,
			css: (t) => `opacity: ${t}`
		};
	}
</script>

<button onclick={() => (visible = !visible)}>toggle</button>

{#if visible}
	<div class="box" style="height: 100px" out:collapse>first</div>
	<div class="box" style="height: 100px" out:measure>second</div>
{/if}
