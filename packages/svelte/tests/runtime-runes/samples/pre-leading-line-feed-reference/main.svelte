<script>
	let name = $state('world');
</script>

<button onclick={() => (name = 'svelte')}>update</button>

<pre>&#10;Name: {name}</pre>
<pre>&#x0A;Name: {name}</pre>
<pre>&NewLine;Name: {name}</pre>
<pre>&#10;Name: {'static'}</pre>
<pre>&#10;Name: {name} <b>!</b></pre>
<pre>&#10;&#10;Name: {name}</pre>
<pre>&#10;Name: static</pre>
