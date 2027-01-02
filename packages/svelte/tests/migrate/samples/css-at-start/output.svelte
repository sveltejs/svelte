<style lang="postcss">
	div:has(:global(span)) { color: red; }
	div > :is(:global(span)) { color: blue; }
	div > :where(:global(span)) { color: green; }
	div > :not(span) { color: black; }
</style>