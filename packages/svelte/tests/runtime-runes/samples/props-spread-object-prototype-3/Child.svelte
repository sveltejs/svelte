<script>
	let { toString, constructor: ctor } = $props();
</script>

<p>{toString.call({ name: 'x' })} {ctor.name}</p>
