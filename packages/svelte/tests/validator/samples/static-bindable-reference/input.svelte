<script>
	let { value = $bindable(), count = $bindable(1), a = value, b = $bindable(value) } = $props();

	const initial = value;
	let copy = $state(count);
	const read = () => value;
	const current = $derived(count);
	value = 1;

	const options = {};
	const { label = value } = $derived(options);
	const { [value]: key } = $derived.by(() => options);
	const { fallback = value } = options;

	[value, count] = [1, 2];
	({ value } = options);
	({ [value]: count = value } = options);
	[count] = [value];
</script>
