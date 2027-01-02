<script>
	let { active = true, attrs = { title: 'Save file' } } = $props();
</script>

<p title={active ? 'Save' : 'Save document'} {...attrs}>a</p>
<b title="Save" {...attrs}>b</b>
<i style="color:{active ? 'red' : 'blue'}">c</i>
<span class={['tab', active && 'tab-active']}>d</span>
<em class={['ui', { 'icon-home': active }]}>e</em>

<style>
	p[title="Save file"] {
		color: red;
	}
	b[title="Save file"] {
		color: red;
	}
	i[style*=" red"] {
		color: red;
	}
	span[class*=" icon-"] {
		color: red;
	}
	span[class^="tab tab-"] {
		color: red;
	}
	em[class*=" icon-"] {
		color: red;
	}
</style>
