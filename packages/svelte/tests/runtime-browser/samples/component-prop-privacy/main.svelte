<script lang="ts">
	import Child from './Child.svelte';
	import Shape from './Shape.svelte';
	let token = $state<string | undefined>('private-token-do-not-publish');
</script>

<button onclick={() => (token = undefined)}>clear</button>
<Child {...{ token, class: { selected: !!token }, id: token }} />
<svg><Shape {token} /></svg>

<style>
	Child[token] { color: red; }
	Child[token^="private-"][token$="publish"][token*="do-not"] { font-size: 20px; }
	Child:is(.selected, #missing):not([token="other"]) { margin-left: 10px; }
	Child[token="PRIVATE-TOKEN-DO-NOT-PUBLISH" i] { margin-right: 12px; }
	Child[token|="private"] { padding-left: 14px; }
	Child[token~="private-token-do-not-publish"] { padding-right: 16px; }
	Child[token="\70 rivate-token-do-not-publish"] { padding-top: 18px; }
	Shape[token] { fill: red; }
</style>
