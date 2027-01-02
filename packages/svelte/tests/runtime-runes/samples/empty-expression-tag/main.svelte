<script lang="ts">
	let count = $state(0);
</script>

<button onclick={() => count++}>{/* a comment */}increment</button>

<output title={/* a comment */} class="a{}b">
	{/* a comment */}
	{count}{}
	{
		// } also a comment
	}
</output>
