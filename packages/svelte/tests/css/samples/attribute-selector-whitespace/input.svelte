<script>
	let active = true;
</script>

<p id="list" class={['button', 'icon-save']}>text</p>
<p id="static" class="a  b">text</p>
<p id="nbsp" class="a&nbsp;b">text</p>
<p id="style" style="color:  red">text</p>
<p id="state" data-state="{active ? 'active' : 'idle'} primary">text</p>
<p id="exact" title=" a ">text</p>

<style>
	#list[class*=" icon-"] { color: green; }
	#static[class*="b "] { color: green; }
	#static[class="a b"] { color: green; }
	#static[class^="a  b "] { color: green; }
	#nbsp.a\a0 b { color: green; }
	#style[style="color: red"] { color: green; }
	#state[data-state^="active "] { color: green; }
	#exact[title=" a "] { color: green; }

	#nbsp.a { color: red; }
	#exact[title="a "] { color: red; }
</style>
