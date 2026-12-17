<script lang="ts">
	class Model {
		options = $state.deep({ n: 0 });
		static options = $state.deep({ n: 1 });
		static data = $state.deep({ n: 2 });
		data = $derived.deep({ n: 3 });
	}

	const model = new Model();
</script>

<output>{model.options.n} {Model.options.n} {Model.data.n} {model.data.n}</output>
