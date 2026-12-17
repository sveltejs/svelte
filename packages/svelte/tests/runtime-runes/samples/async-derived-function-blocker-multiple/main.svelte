<script lang="ts">
	function get() {
		return { answer: b };
	}

	const { answer } = $derived(get()),
		b = $derived(await 42);
</script>

<output>{answer}</output>
