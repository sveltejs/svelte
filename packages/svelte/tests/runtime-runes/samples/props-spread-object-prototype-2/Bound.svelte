<script>
	let { constructor: ctor = $bindable() } = $props();
</script>

<button onclick={() => (ctor = Array)}>{ctor.name}</button>
