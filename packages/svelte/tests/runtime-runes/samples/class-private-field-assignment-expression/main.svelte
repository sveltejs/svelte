<script lang="ts">
	class Box {
		#items: string[] | undefined;

		static add(box: Box, item: string) {
			(box.#items ??= []).push(item);
		}

		static replace(box: Box, items: string[]) {
			return (box.#items = items);
		}

		get list() {
			return this.#items?.join(',');
		}
	}

	const box = new Box();
	let list = $state(box.list);

	function add() {
		Box.add(box, 'a');
		Box.add(box, 'b');
		list = box.list;
	}

	function replace() {
		const items = Box.replace(box, ['c']);
		list = `${items} ${box.list} ${Object.keys(box)}`;
	}
</script>

<button onclick={add}>add</button>
<button onclick={replace}>replace</button>

<output>{list}</output>
