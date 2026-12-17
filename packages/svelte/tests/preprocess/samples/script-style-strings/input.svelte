<p data-positive={1 > 0} title="<style>">{'{}<script>'}</p>

<script>
	const printStyles = "<style>body { margin: 0 }</style>";
</script>

<pre>{printStyles}</pre>

<style>
	pre::before { content: "<script>example</script>"; }
</style>
