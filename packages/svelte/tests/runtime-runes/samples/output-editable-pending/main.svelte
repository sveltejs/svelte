<script lang="ts">
	const text = $derived(await Promise.resolve('ready'));
</script>

<output contenteditable>{text}</output>
<output>{text}</output>
