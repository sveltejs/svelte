<script lang="ts">
	let visible = $state(true);
	let x = $state(1);

	function slide(node: Element, params: { x: number }) {
		return {
			duration: 100,
			tick: (t: number, u: number) => {
				node.setAttribute('data-x', `${u * params.x}`);
			}
		};
	}
</script>

<button onclick={() => (visible = !visible)}>toggle</button>
<button onclick={() => (x = 10)}>change</button>

<output>
	{#if visible}
		<p out:slide={{ x }}>hello</p>
	{/if}
</output>
