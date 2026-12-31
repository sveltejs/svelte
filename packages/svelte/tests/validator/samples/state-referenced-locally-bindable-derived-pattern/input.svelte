<script>
	let { color = $bindable('red'), theme = $bindable({}) } = $props();

	const { accent = color } = $derived(theme);
	const { [color]: keyed } = $derived(theme);
	const { other = color } = $derived.by(() => theme);
</script>

<button onclick={() => (color = 'blue')}>{accent}{keyed}{other}</button>
