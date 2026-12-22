<script lang="ts">
	function get() {
		return value;
	}

	const a = $derived(get());
	const { value = fallback } = $derived({});
	const fallback = $derived(await 42);
</script>

<output>{a}</output>
