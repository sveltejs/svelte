<script lang="ts">
	let show_header = $state(true);
	let header_width = $state<number>();
	let width = $state<number>();
</script>

{#if show_header}
	<header bind:clientWidth={header_width}>Header</header>
{/if}

<dialog {@attach (d) => d.showModal()}>
	<canvas width={width} bind:clientWidth={width}></canvas>
	<output>{width}</output>
</dialog>
