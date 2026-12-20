<script lang="ts">
	import Child from './Child.svelte';
	const props = { class: 'foo:bar', id: 'save.button' };
</script>

<Child class="foo:bar" id="save.button" />
<Child {...props} />

<style>
	Child.foo\:bar { margin-left: 17px; }
	Child#save\.button { padding-left: 19px; }
</style>
