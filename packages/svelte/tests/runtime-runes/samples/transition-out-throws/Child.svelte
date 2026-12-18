<script lang="ts">
	function out_fails(node: Element): never {
		throw new Error('out failed');
	}
</script>

<p out:out_fails|global>child</p>
