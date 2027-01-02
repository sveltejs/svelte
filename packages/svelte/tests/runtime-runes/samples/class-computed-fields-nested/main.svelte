<script lang="ts">
	class Outer {
		#_0 = $derived('value' as const);

		make() {
			return class {
				[this.#_0] = $state(42);
			};
		}
	}

	const Inner = new Outer().make();
</script>

<output>{new Inner().value}</output>
