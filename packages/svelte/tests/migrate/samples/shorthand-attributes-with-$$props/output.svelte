<script>
	import Foo from './Foo.svelte';

	let { ...props } = $props();

	console.log(props);
</script>

<Foo title={props.title} />
<div title={props.title} class:active={props.active} style:color={props.color}></div>
<div title={props.title} class:active={props.active} style:color={props.color}></div>
