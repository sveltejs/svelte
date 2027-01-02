<style lang="postcss">
	div:has(span) { color: red; }
	div > :is(span) { color: blue; }
	div > :where(span) { color: green; }
	div > :not(span) { color: black; }
</style>
