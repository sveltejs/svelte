<script>
	class Example {
		value = $derived.deep.by(() => {
			const answer = 40;
			return { answer: answer + 2 };
		});
	}
</script>
