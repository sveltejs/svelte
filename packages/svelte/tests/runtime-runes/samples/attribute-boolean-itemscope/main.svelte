<script>
	let flag = $state(true);
	let spread = $derived({ itemscope: flag });
</script>

<button onclick={() => (flag = !flag)}>toggle</button>

<div itemscope={flag}></div>
<div {...spread}></div>
<svelte:element this="div" itemscope={flag}></svelte:element>
<div itemscope=""></div>
