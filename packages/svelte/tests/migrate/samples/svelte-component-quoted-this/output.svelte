<script>
	import Foo from './Foo.svelte';
	import Bar from './Bar.svelte';

	let { x } = $props();

	const SvelteComponent = $derived(x ? Foo : Bar);
	const SvelteComponent_1 = $derived(x ? Bar : Foo);
</script>

<Foo />
<SvelteComponent {x} />
<SvelteComponent_1>content</SvelteComponent_1>
