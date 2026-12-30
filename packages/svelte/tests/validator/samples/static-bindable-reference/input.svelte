<script>
	let { value = $bindable(), count = $bindable(1), a = value, b = $bindable(value) } = $props();

	const initial = value;
	let copy = $state(count);
	const read = () => value;
	const current = $derived(count);
	value = 1;
</script>
