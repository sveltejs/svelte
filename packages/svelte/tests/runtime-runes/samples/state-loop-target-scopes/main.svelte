<script module lang="ts">
	let found = $state({ id: 'default' });

	export function find(items: { id: string }[]) {
		for (found of items) break;
		return found;
	}
</script>

<script lang="ts">
	class Item {
		#active = $state(true);

		static pick(items: Item[]) {
			for (selected of items) if (selected.#active) break;
		}
	}

	let selected = $state<Item>();
	Item.pick([new Item()]);

	const found = find([{ id: 'a' }]);

	function choose(items: string[]) {
		switch (items.length) {
			case 0:
				let choice = $state('none');
				for (choice of items);
				return choice;
		}
	}

	let mode = 0;

	function shadow() {
		switch (mode) {
			case 0:
				let mode = $state(1);
				for (mode of [2]);
				return mode;
			default:
				return 'default';
		}
	}

	let kind = $state('');
	for (kind of ['a']);

	function outer() {
		switch (kind) {
			case 'a':
				const kind = 'found';
				return kind;
			default:
				return 'missing';
		}
	}

	const readers: Array<() => string> = [];

	for (let i = 0, value = $state(''); i < 2; i++) {
		for (value of [['a'], ['b']][i]) break;
		readers.push(() => value);
	}
</script>

<output>{selected instanceof Item} {found.id} {choose([])} {shadow()} {outer()} {readers.map((read) => read()).join(',')}</output>
