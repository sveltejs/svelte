<script lang="ts">
	let { user } = $state(await Promise.resolve({ user: { n: 1 } }));
	let [item] = $state([{ n: 2 }]);
	let { n, rows: [row] = await Promise.resolve([{ n }]) } = $state({ n: 3 });
</script>

<button onclick={() => user.n++}>increment</button>
<output>{user.n} {item.n} {row.n}</output>
