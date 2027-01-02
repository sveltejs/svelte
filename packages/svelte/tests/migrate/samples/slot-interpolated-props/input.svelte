<script>
	let a = 3;
	let b = 4;
</script>

<slot x="{a} items" />
<slot prefix="count: {a}" both="prefix {a} middle {b} suffix" adjacent="{a}{b}" />
<slot
	special="{a} `backtick` ${b} \slash"
	literal_tpl="{a} &dollar;&#123;b&#125;"
	bs_tpl="{a} \&dollar;&#123;b&#125;"
	entity="a &amp; {b}"
	cr="a&#13;b{a}"
	lf="Status:&#10;{a}"
/>
<slot
	unquoted=hello
	escaped="a\b"
	entity_text="a &amp; b"
	cr_text="a&#13;b"
	sq='hello'
	sq_dquote='a " b'
	empty=""
	empty_sq=''
	single_expr="{a}"
	{a}
	seq="{(a, b)}"
	flag
/>
<slot
	nullable="{null} items"
	undef="{undefined} items"
	num="{1} items"
	sum="{a + 1} items"
	fallback="{a || b} items"
	fallback_lit="{a || 'none'} items"
	cond="{a ? b : null} items"
	cond_lit="{a === 1 ? 'item' : 'items'} today"
	seq_tpl="{(a, b)} items"
	coalesced="{a ?? 'none'} items"
	comment="{a // trailing comment
	} items"
/>
<slot
	multiline="line1
line2"
	multiline_expr="line1
{a} line2"
/>
<Wrapper let:value>
	<slot name="detail" title="Status:&#10;{value}" />
</Wrapper>
