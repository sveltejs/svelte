<script lang="ts">
	let count = $state(0);
	let result = $derived.deep({ nested: { count } });
</script>

<button onclick={() => result.nested.count++}>increment</button>
<button onclick={() => result = { nested: { count: 10 } }}>override</button>
<button onclick={() => count += 5}>recompute</button>

<output>{result.nested.count}</output>
