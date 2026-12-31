<script lang="ts">
	let calls = 0;
	function create() {
		return { id: ++calls, name: 'Alice' };
	}

	let {
		user: { id, name } = create(),
		other: { id: other } = create()
	} = $state.raw({ other: { id: 42 } });
	const count = calls;
</script>

<output>{id} {name} {other} {count}</output>
