<script lang="ts">
	let calls = 0;
	function create() {
		return { id: ++calls, name: 'Alice' };
	}

	let {
		user: { id, name } = $state.deep(create()),
		other: { id: other } = $state.deep(create())
	} = $state.raw({ other: { id: 42 } });
	const count = calls;
</script>

<output>{id} {name} {other} {count}</output>
