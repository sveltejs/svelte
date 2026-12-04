<script>
	import Foo from './Foo.svelte';
	import Bar from './Bar.svelte';

	export let x;
</script>

<svelte:component this="{Foo}" />
<svelte:component this='{x ? Foo : Bar}' {x} />
<svelte:component this = "{x ? Bar : Foo}">content</svelte:component>
