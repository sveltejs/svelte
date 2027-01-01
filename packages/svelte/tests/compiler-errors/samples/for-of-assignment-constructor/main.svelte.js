class Example {
	#selected = $state({ name: 'none' });

	constructor(items) {
		for (this.#selected of items) {
		}
	}
}
