<script lang="ts">
	let { y } = $props();
</script>

<svelte:window bind:scrollY={() => y.current, (value) => y.set(value, { duration: 0 })} />
