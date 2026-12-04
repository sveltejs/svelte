<script>
	function log(value) {
		console.log(value);
	}
</script>

<svelte:window on:keydown={() => log($$props.key)} />

<button on:click={() => ($$props.count += 1)}>{$$props.count}</button>
<button on:click|preventDefault={() => log($$props.a)} on:click={() => log($$props.b)}>both</button>
<svelte:element this="div" on:click={() => log($$props.c)}>element</svelte:element>
