<script>
	let { icon = 'icon-b' } = $props();
</script>

<p title=" a">a</p>
<p title="b ">b</p>
<p title=" ">c</p>
<p class="
	foo
	icon-a
">d</p>
<p class="bar {icon}">e</p>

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
</style>
