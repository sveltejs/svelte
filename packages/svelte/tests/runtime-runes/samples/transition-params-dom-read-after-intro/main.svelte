<script lang="ts">
	let visible = $state(false);
	let node: HTMLDivElement;

	function move(element: HTMLDivElement, params: { width: number }) {
		return {
			duration: 1000,
			tick: (t: number) => {
				element.setAttribute('x', `${params.width}:${t}`);
			}
		};
	}
</script>

<button onclick={() => (visible = true)}>show</button>
<button onclick={() => (visible = false)}>reverse</button>

{#if visible}
	<div bind:this={node} transition:move={{ width: node?.offsetWidth ?? 0 }}></div>
{/if}
