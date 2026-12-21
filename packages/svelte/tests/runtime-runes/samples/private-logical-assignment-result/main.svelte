<script lang="ts">
	class Model {
		#items = $state<number[] | null>(null);

		initialize() {
			const models = [this];
			(models.pop()!.#items ??= []).push(1);
		}

		get length() {
			return this.#items?.length;
		}
	}

	const model = new Model();
	model.initialize();
</script>

<output>{model.length}</output>
