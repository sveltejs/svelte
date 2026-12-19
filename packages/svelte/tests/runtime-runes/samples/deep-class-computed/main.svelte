<script lang="ts">
	const key = 'second';
	const other = 'third';
	class Model {
		key = $state.deep({ n: 1 });
		[key] = $state.deep({ n: 2 });
		[other] = $state.deep({ n: 3 });
		other = $derived.deep({ n: 4 });
	}
	const m = new Model();
</script>

<output>{m.key.n} {m.second.n} {m.third.n} {m.other.n}</output>
