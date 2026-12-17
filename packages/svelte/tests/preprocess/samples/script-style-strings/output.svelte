<p data-positive={1 > 0} title="<style>">{'{}<script>'}</p>

<script lang="ts">
	const printStyles = "<style>body { margin: 0 }</style>";
</script>

<pre>{printStyles}</pre>

<style lang="scss">
	pre::before { content: "<script>example</script>"; }
</style>
