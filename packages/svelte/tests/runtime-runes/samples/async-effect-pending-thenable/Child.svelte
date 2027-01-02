<script lang="ts">
	let { page, requests, setup } = $props();
	let data = $derived(await requests[page].promise);
	await setup();
</script>

<p>{data}</p>
