<script module>
	export { snip };
</script>

{#snippet snip(test)}
	{const test2 = `${test}2`}
	{test}
	{test2}
{/snippet}
