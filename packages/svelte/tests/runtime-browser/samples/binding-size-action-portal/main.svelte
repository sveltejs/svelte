<script lang="ts">
	let show_header = $state(true);
	let header_width = $state<number>();
	let width = $state<number>();

	function portal(node: HTMLElement) {
		document.body.append(node);
		return { destroy: () => node.remove() };
	}
</script>

{#if show_header}
	<header bind:clientWidth={header_width}>Header</header>
{/if}

<aside style="width: 120px">
	<!-- svelte-ignore action_deprecated -->
	<div use:portal>
		<canvas style="max-width: 100%" width={width} bind:clientWidth={width}></canvas>
		<output>{width}</output>
	</div>
</aside>
