<script lang="ts">
	let { get, set } = $props();
</script>

<svelte:window bind:scrollY={get, set} />
