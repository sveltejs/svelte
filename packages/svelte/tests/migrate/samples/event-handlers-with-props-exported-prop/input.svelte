<script>
	export let onclick;
</script>

<button on:click={onclick}>{$$props.label}</button>
<button on:click|preventDefault={onclick}>prevent</button>
