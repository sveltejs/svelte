<script lang="ts">
	import Thing from './Thing.svelte';
</script>

<div class="foo"><Thing class="big" /></div>
<div class="bar"><Thing disabled /></div>

<style>
	.foo {
		Thing.big { color: red; }
	}

	.bar {
		Thing[disabled="true"] {
			color: blue;
			strong { color: green; }
		}
	}

	Thing { font-size: 2em; }
	Thing > :disabled { opacity: 0.5; }
	Thing.big > :disabled::before { content: "unavailable"; }
</style>
