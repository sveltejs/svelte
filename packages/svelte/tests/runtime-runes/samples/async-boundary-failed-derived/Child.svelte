<script lang="ts">
	let { status } = $props();
	const label = $derived(status === 403 ? await Promise.resolve('forbidden') : 'ok');
</script>

<output>status: {status}, label: {label}</output>
