<script>
	import Child from './child.svelte';
</script>

<span>
	<Child class="child" />
</span>

<style>
	:local(.child) {
		color: red;
	}
</style>
