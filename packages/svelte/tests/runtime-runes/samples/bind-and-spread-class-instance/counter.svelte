<script>
	let { value = $bindable(), ...rest } = $props();
</script>

<button {...rest} onclick={() => value++}>{value}</button>
