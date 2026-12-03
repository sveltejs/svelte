<script module>
	if (!customElements.get('fancy-button')) {
		customElements.define(
			'fancy-button',
			class extends HTMLButtonElement {
				/** @type {string | null} */
				#label = null;

				get label() {
					return this.#label;
				}

				/** @param {string | null} value */
				set label(value) {
					this.#label = value;
					this.textContent = value === null ? 'cleared' : value;
				}
			},
			{ extends: 'button' }
		);
	}

	if (!customElements.get('fancy-option')) {
		customElements.define(
			'fancy-option',
			class extends HTMLOptionElement {},
			{ extends: 'option' }
		);
	}
</script>

<script>
	/** @type {string | null} */
	let label = $state('hello');

	const items = [{ id: 1, name: 'one' }, { id: 2, name: 'two' }];
	let selected = $state(items[1]);
</script>

<button is="fancy-button" {label}></button>
<button is="fancy-button" {...{ label }}></button>

<button id="update" onclick={() => (label = 'world')}>update</button>
<button id="clear" onclick={() => (label = null)}>clear</button>

<select bind:value={selected}>
	{#each items as item}
		<option is="fancy-option" {...{ value: item }}>{item.name}</option>
	{/each}
</select>
<span id="selected">{selected.id}</span>
