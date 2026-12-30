<script>
	let { active = true } = $props();
</script>

<span class={active ? 'tab-active' : 'tab-inactive'}>a</span>
<button aria-label="Open {active ? 'menu' : 'settings'}">b</button>
<p class="
	tab-label
	tab-active">c</p>
<i class="foo">d</i>
<b class="bar {active ? 'baz' : 'qux'}">e</b>
<em class={['one', active && 'two']}>f</em>

<style>
	span[class*=" icon-"] {
		color: red;
	}
	[aria-label="Save file"] {
		color: red;
	}
	[aria-label="Open menu"] {
		color: red;
	}
	p[class^="tab "] {
		color: red;
	}
	p[class^="tab-label tab"] {
		color: red;
	}
	i[class^="foo "] {
		color: red;
	}
	i[class$="foo "] {
		color: red;
	}
	b[class="bar baz"] {
		color: red;
	}
	b[class="bar foo"] {
		color: red;
	}
	em[class^="one two"] {
		color: red;
	}
</style>
