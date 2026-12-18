<script>
	let { foo } = $props();
</script>

<!-- ok -->
<Button on:click={foo}>click me</Button>
<Button on:click={foo}>click me</Button>

<!-- warn -->
<slot></slot>
<slot name="foo"></slot>
<button on:click={foo}>click me</button>
<div use:foo={42}></div>
