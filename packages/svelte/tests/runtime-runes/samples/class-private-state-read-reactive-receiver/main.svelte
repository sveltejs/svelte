<script lang="ts">
	class Item {
		#label = $state('');

		constructor(label: string) {
			this.#label = label;
		}

		static selected_label() {
			return selected.#label;
		}
	}

	let selected = $state(new Item('First'));
</script>

<button onclick={() => (selected = new Item('Second'))}>Select next</button>
<output>{Item.selected_label()}</output>
