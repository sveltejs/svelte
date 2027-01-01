<p>hi</p>

<style lang="postcss">
	div:has(:global(span)) {}
	div > :is(:global(span)) {}
	div > :where(:global(span)) {}
	div > :not(span) {}
	div:has(:global(span)) {}
	div:has(    :global(span)) {}
	:global(button:has(.x)) {}
	div:has(:global(:is(span))) {}
	div[data-x=":HAS("] {}
	/* div:HAS(span) {} */
	div::before { content: ':IS('; }
</style>
