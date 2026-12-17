<script lang="ts">
	class Model {
		#items = $state.deep<number[] | null>(null);

		initialize() {
			const self = () => this;
			(self().#items ??= []).push(1);
		}

		get length() {
			return this.#items?.length;
		}
	}

	const model = new Model();
	model.initialize();
</script>

<output>{model.length}</output>
