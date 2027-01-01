<script lang="ts">
	let count = $state(1);
</script>

<output contenteditable>Total: {count}</output>
<button onclick={() => count++}>Add</button>
