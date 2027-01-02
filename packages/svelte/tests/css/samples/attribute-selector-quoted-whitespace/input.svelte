<script>
	let { icon = 'icon-b', featured = true } = $props();
</script>

<p title=" a">a</p>
<p title="b ">b</p>
<p title=" ">c</p>
<p class="
	foo
	icon-a
">d</p>
<p class="bar {icon}">e</p>
<p data-tags=" {featured ? 'featured' : 'standard'} ">f</p>
<p title="g">g</p>
<span class="
	foo
	icon-a
">h</span>
<button aria-label={featured ? 'Open menu' : 'Close menu'}>i</button>

<style>
	[title=" a"] {
		color: red;
	}
	[title^=" a"] {
		color: red;
	}
	[title='b '] {
		color: red;
	}
	[title=" "] {
		color: red;
	}
	[title=b ] {
		color: red;
	}
	[class*=" icon-a"] {
		color: red;
	}
	[class*=" icon-b"] {
		color: red;
	}
	[title=" g "] {
		color: red;
	}
	[data-tags=" featured "] {
		color: red;
	}
	span[class^="foo "] {
		color: red;
	}
	span[class="foo icon-a"] {
		color: red;
	}
	[aria-label="Save file"] {
		color: red;
	}
</style>
