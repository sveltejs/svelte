<script lang="ts">
	let value = $state('b');

	function mark(node: HTMLElement) {
		node.dataset.bound = 'true';
	}
</script>

<select bind:value bind:this={null, mark}>
	<option value="a">a</option>
	<option value="b" bind:this={null, mark}>b</option>
</select>
