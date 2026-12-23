<script>
	import Foo from './Foo.svelte';

	export let title;
	export let active;
	export let color;

	console.log($$props);
</script>

<Foo {title} />
<div {title} class:active style:color></div>
<div title={title} class:active={active} style:color={color}></div>
