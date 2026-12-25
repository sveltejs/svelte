<script lang="ts">
	let show = $state(true);

	// like `slide` with a zero duration: the outro's final styles collapse the element
	function collapse(node: HTMLElement, { duration = 0 } = {}) {
		return {
			duration,
			css: (t: number) => `height: ${t * 100}px`
		};
	}

	// a timed outro whose transition function records the current height of the
	// element above it at the moment it is called
	function measure(node: HTMLElement) {
		const first = node.previousElementSibling as HTMLElement;
		node.dataset.measured = first.style.height;
		return {
			duration: 100,
			css: (t: number) => `opacity: ${t}`
		};
	}
</script>

<button onclick={() => (show = !show)}>toggle</button>

{#if show}
	<p style="height: 100px" out:collapse>first</p>
	<p out:measure>second</p>
{/if}
