<script lang="ts">
	let state = $state.deep({ count: 0 });
	const container = { item: $state.deep({ count: 0 }) };
</script>

<button onclick={() => state = { count: 10 }}>replace</button>
<button onclick={() => state.count++}>increment state</button>
<button onclick={() => container.item.count++}>increment item</button>

<output>{state.count} {container.item.count}</output>
