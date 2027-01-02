<script>
	/**
	 * @typedef {Object} Props
	 * @property {import('svelte').Snippet<[any]>} [children]
	 * @property {import('svelte').Snippet<[any]>} [detail]
	 */

	/** @type {Props} */
	let { children, detail } = $props();
	let a = 3;
	let b = 4;
</script>

{@render children?.({ x: `${a ?? ''} items`, })}
{@render children?.({ prefix: `count: ${a ?? ''}`, both: `prefix ${a ?? ''} middle ${b ?? ''} suffix`, adjacent: `${a ?? ''}${b ?? ''}`, })}
{@render children?.({ special: `${a ?? ''} \`backtick\` $${b ?? ''} \\slash`, literal_tpl: `${a ?? ''} \${b}`, bs_tpl: `${a ?? ''} \\\${b}`, entity: `a & ${b ?? ''}`, cr: `a\rb${a ?? ''}`, lf: `Status:\n${a ?? ''}`, })}
{@render children?.({ unquoted: "hello", escaped: "a\\b", entity_text: "a & b", cr_text: "a\rb", sq: 'hello', sq_dquote: 'a " b', empty: "", empty_sq: '', single_expr: a, a, seq: (a, b), flag: true, })}
{@render children?.({ nullable: ` items`, undef: ` items`, num: `${1} items`, sum: `${a + 1} items`, fallback: `${(a || b) ?? ''} items`, fallback_lit: `${a || 'none'} items`, cond: `${(a ? b : null) ?? ''} items`, cond_lit: `${a === 1 ? 'item' : 'items'} today`, seq_tpl: `${(a, b) ?? ''} items`, coalesced: `${a ?? 'none'} items`, comment: `${a ?? ''} items`, })}
{@render children?.({ multiline: "line1\nline2", multiline_expr: `line1\n${a ?? ''} line2`, })}
<Wrapper>
	{#snippet children({ value })}
		{@render detail?.({ title: `Status:\n${value ?? ''}`, })}
	{/snippet}
</Wrapper>
