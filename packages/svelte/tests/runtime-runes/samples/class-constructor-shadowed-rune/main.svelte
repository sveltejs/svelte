<script lang="ts">
	class Model {
		value: number;

		constructor($state: (value: number) => number) {
			this.value = $state(1);
		}
	}

	const model = new Model(n => n + 1);
</script>

<output>{model.value}</output>
