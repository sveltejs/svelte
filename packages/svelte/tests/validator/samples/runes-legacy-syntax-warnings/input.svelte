<script>
	let { foo } = $props();
</script>

<!-- ok -->
<Button onclick={foo}>click me</Button>

<!-- warn -->
<Button on:click={foo}>click me</Button>
<slot></slot>
<slot name="foo"></slot>
<button on:click={foo}>click me</button>
<div use:foo={42}></div>
