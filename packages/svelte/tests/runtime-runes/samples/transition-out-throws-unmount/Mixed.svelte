<script lang="ts">
	function broken(_node: Element) {
		throw new Error('out failed');
	}

	function fade(_node: Element) {
		return { duration: 20 };
	}
</script>

<p out:broken>a</p>
<p out:fade>b</p>
