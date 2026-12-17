<script>
	const printStyles = "<style>body { margin: 0 }</style>";
</script>

<pre>{printStyles}</pre>

<style>
	pre::before { content: "<script>example</script>"; }
</style>
