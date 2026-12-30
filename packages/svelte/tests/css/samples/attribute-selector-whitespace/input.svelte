<script>
	let active = true;
</script>

<p class={['button', 'icon-save']}>text</p>
<p class="btn">text</p>
<p style="color:  red">text</p>
<p data-state="{active ? 'active' : 'idle'} primary">text</p>
<p data-static=" a ">text</p>

<style>
	[class*=" icon-"] { color: green; }
	[class*="btn "] { color: green; }
	[style="color: red"] { color: green; }
	[data-state^="active "] { color: green; }
	[data-static=" a "] { color: green; }

	[data-static="a "] { color: red; }
</style>
