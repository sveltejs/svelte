<script lang="ts">
	let content = $state('<p>a</p><!----><p>b</p>');
</script>

<button onclick={() => (content = '<p>c</p>')}>update</button>

<output>{@html content} {@html '<!-->'}!</output>
