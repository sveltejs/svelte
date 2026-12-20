<script lang="ts">
	const items = ['apple', 'banana', 'cherry'];
	let first = $state('');
	let selected = $state('none');
	let key = $state('');

	for (first of items) break;

	class Picker {
		#current = $state('');

		get current() {
			return this.#current;
		}

		pick() {
			for (this.#current of items) if (this.#current.startsWith('c')) break;
		}
	}

	const picker = new Picker();

	let last = $state(0);

	async function* numbers() {
		yield 1;
		yield 2;
	}

	async function count() {
		for await (last of numbers());
	}

	function pick() {
		for (selected of items) if (selected.startsWith('b')) break;
		for (key in { a: 1, b: 2 });
		for ({ key } of [{ key: key + 'c' }]);
		picker.pick();
	}
</script>

<button onclick={pick}>pick</button>
<button onclick={count}>count</button>
<output>{first} {selected} {key} {picker.current} {last}</output>
