<script lang="ts">
	let x = $state(0);

	function click() {
		scrollTo({ top: 1000, behavior: 'smooth' });
		setTimeout(() => (x = 300), 80);
	}
</script>

<svelte:window bind:scrollX={x} />

<button style="position: fixed" onclick={click}>scroll</button>
<div style="width: 5000px; height: 5000px"></div>
