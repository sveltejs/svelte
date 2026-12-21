<script lang="ts">
	let { user } = $state.deep(await Promise.resolve({ user: { n: 1 } }));
	let [item] = $state.deep([{ n: 2 }]);
	let { n, rows: [row] = $state.deep(await Promise.resolve([{ n }])) } = $state.deep({ n: 3 });
</script>

<button onclick={() => user.n++}>increment</button>
<output>{user.n} {item.n} {row.n}</output>
