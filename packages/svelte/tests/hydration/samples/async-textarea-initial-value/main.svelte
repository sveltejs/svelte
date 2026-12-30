<script>
	let { text } = $props();
</script>

<svelte:element this="textarea">{await text}</svelte:element>
<svelte:element this="textarea" defaultValue={await text} />
<textarea {...{ value: await text }}></textarea>
