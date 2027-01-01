<script lang="ts">
	let name = $state('world');
</script>

<button onclick={() => (name = 'svelte')}>update</button>

<pre>
  hello {name}
</pre>

<pre>
  hello {'static'}
</pre>

<pre>
  hello {name} <b>!</b>
</pre>

<pre>

  hello {name}
</pre>

<pre>
<!-- comment -->
  hello {name}
</pre>

<pre>
<!-- comment -->
  hello static
</pre>

<pre>
<!-- comment -->hello {name}
</pre>
