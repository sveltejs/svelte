<script lang="ts">
	let x = $state(0);
	let y = $state<number | null>(null);
	let visible = $state(true);
</script>

{#if visible}
	<section bind:scrollLeft={x} bind:scrollTop={y} onscroll={() => console.log(x, y)}></section>
{/if}

<output>{y}</output>
<button onclick={() => (visible = !visible)}>toggle</button>
