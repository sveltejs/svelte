<script lang="ts">
	const a = $derived(get()), b = await 1;
	const get = () => 41;
</script>

<output>{a + b}</output>
