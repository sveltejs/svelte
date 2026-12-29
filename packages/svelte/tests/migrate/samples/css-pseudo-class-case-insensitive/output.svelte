<p>hi</p>

<style lang="postcss">
	div:HAS(:global(span)) {}
	div > :IS(:global(span)) {}
	div > :WHERE(:global(span)) {}
	div > :NOT(span) {}
	div:HAS(:GLOBAL(span)) {}
	div:has(    :GLOBAL(span)) {}
	:GLOBAL(button:HAS(.x)) {}
	div:HAS(:global(:IS(span))) {}
</style>