<script lang="ts">
	let visible = $state(false);
	let x = $state(-100);

	function move(node: HTMLDivElement, params: { x: number }) {
		return {
			duration: 1000,
			tick: (t: number) => {
				node.setAttribute('x', `${params.x}:${t}`);
			}
		};
	}
</script>

<button onclick={() => (visible = true)}>show</button>
<button
	onclick={() => {
		x = 100;
		visible = false;
	}}>reverse</button
>

{#if visible}
	<div transition:move={{ x }}></div>
{/if}
