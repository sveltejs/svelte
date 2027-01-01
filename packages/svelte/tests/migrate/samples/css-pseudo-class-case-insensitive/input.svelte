<p>hi</p>

<style lang="postcss">
	div:HAS(span) {}
	div > :IS(span) {}
	div > :WHERE(span) {}
	div > :NOT(span) {}
	div:HAS(:GLOBAL(span)) {}
	div:has(    :GLOBAL(span)) {}
	:GLOBAL(button:HAS(.x)) {}
	div:HAS(:IS(span)) {}
	div[data-x=":HAS("] {}
	/* div:HAS(span) {} */
	div::before { content: ':IS('; }
</style>
