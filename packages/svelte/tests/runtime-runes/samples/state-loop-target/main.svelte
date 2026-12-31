<script lang="ts">
	let selected = $state('none');
	let key = $state('none');

	class Picker {
		#value = $state('none');

		get value() {
			return this.#value;
		}

		pick() {
			for (this.#value of ['first', 'last']) {}
		}
	}

	const picker = new Picker();

	function pick() {
		for (selected of ['apple', 'banana', 'cherry']) {
			if (selected.startsWith('b')) break;
		}
		for (key in { a: 1, b: 2 }) {}
		picker.pick();
	}
</script>

<button onclick={pick}>pick</button>
<button onclick={() => (selected = 'none')}>reset</button>
<output>{selected} {key} {picker.value}</output>
