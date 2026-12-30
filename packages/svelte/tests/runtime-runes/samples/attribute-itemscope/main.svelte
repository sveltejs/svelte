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
<custom-element class="custom-literal" itemscope={false}></custom-element>
<custom-element class="custom-off" itemscope={off}></custom-element>
<custom-element class="custom-on" itemscope={on}></custom-element>
<custom-element class="custom-spread-off" {...{ itemscope: off }}></custom-element>
<custom-element class="custom-spread-on" {...{ itemscope: on }}></custom-element>
<custom-element class="custom-mixed" itemScope={off}></custom-element>
<custom-element class="custom-spread-mixed" {...{ itemScope: off }}></custom-element>
