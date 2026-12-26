<script>
	let { on, off } = $props();
</script>

<div class="literal" itemscope={false}></div>
<div class="off" itemscope={off}></div>
<div class="on" itemscope={on}></div>
<div class="spread-off" {...{ itemscope: off }}></div>
<div class="spread-on" {...{ itemscope: on }}></div>
<svelte:element this={'div'} class="dynamic-off" itemscope={off}></svelte:element>
<svelte:element this={'div'} class="dynamic-on" itemscope={on}></svelte:element>
