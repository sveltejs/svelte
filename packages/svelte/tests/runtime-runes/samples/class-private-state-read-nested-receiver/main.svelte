<script lang="ts">
	class Item {
		text: string;
		next: Item | undefined;
		#label = $derived(this.text);
		#linked = $derived(this.next);

		constructor(text: string, next?: Item) {
			this.text = text;
			this.next = next;
		}

		linked_label() {
			return this.#linked ? this.#linked.#label : '';
		}
	}

	const item = new Item('First', new Item('Second'));
</script>

<output>{item.linked_label()}</output>
