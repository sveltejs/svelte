<script>
	import { preventDefault, handlers } from 'svelte/legacy';

	/** @type {{ [key: string]: any }} */
	let { ...props } = $props();
	function log(value) {
		console.log(value);
	}
</script>

<svelte:window onkeydown={() => log(props.key)} />

<button onclick={() => (props.count += 1)}>{props.count}</button>
<button onclick={handlers(preventDefault(() => log(props.a)), () => log(props.b))}>both</button>
<svelte:element this={"div"} onclick={() => log(props.c)}>element</svelte:element>