<script>
	import { preventDefault } from 'svelte/legacy';

	let { ...props } = $props();
</script>

<button onclick={props.onclick}>{props.label}</button>
<button onclick={preventDefault(props.onclick)}>prevent</button>