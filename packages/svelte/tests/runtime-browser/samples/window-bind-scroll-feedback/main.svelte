<script lang="ts">
	let page = $state(0);
</script>

<svelte:window
	bind:scrollY={() => page * innerHeight, (y) => (page = Math.floor(y / innerHeight))}
/>

<div style="position: fixed">
	<output>{page}</output>
	<button onclick={() => (page = 3)}>last</button>
	<button onclick={() => (page = 1)}>previous</button>
</div>
<div style="height: 350vh"></div>
