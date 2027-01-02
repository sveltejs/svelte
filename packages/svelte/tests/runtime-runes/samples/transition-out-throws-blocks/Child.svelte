<script lang="ts">
	function broken(_node: Element) {
		throw new Error('out failed');
	}
</script>

<p out:broken>component</p>
