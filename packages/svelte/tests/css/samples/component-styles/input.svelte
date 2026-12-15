<script lang="ts">
	import Thing from './Thing.svelte';
</script>

<div class="foo"><Thing class="big" id="a" /></div>
<div class="bar"><Thing disabled /></div>
<Thing />

<style>
	.foo {
		Thing.big#a { color: red; }
	}

	.bar > Thing[disabled="true"] {
		color: blue;
		strong { font-weight: bold; }
		& > :disabled { opacity: 0.5; }
	}

	Thing { padding: 1em; }
	Thing.big > :disabled::before { content: "disabled"; }
	Thing > :not(:disabled) strong { color: purple; }
	Thing strong { color: green; }
	Thing { margin: 0; }
</style>
