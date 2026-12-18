<script lang="ts">
	import Child from './Child.svelte';
</script>

<Child token="private-token-do-not-publish" />

<style>
	Child[token] { color: red; }
</style>
