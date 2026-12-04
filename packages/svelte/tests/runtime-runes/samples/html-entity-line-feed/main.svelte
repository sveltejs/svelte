<script>
	import Component from './Component.svelte';
</script>

<span id="attr" title="A&#x0A;B"></span>
<span id="attr-decimal" title="A&#10;B"></span>
<span id="attr-other-entity" title="&copy;"></span>

<Component text="A&#x0A;B" />

<pre id="pre">A&#x0A;B</pre>
<pre id="pre-decimal">A&#10;B</pre>
<pre id="pre-named">A&NewLine;B</pre>
<pre id="pre-expression">{'x'}A&#10;B</pre>
<p id="text">A&#10;B</p>
