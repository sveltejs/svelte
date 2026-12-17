<script>
	import Bla from './Bla.svelte';
</script>

<Bla>
	<!-- svelte-ignore class_directive_deprecated -->
	<button slot="foo" class:bar on:click={clickFn} let:bar let:clickFn>{bar}</button>
</Bla>
