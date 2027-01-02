class Example {
	#value = $state(0);

	async pick() {
		for await ([this.#value] of [[1]]) {
		}
	}
}
