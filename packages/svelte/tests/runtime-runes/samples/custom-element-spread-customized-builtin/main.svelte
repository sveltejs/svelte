<script module>
	if (!customElements.get('camel-case-button')) {
		customElements.define(
			'camel-case-button',
			class extends HTMLButtonElement {
				set buttonConfig(value) {
					this.textContent = value.label;
				}
			},
			{ extends: 'button' }
		);
	}
</script>

<button is="camel-case-button" {...{ buttonConfig: { label: 'save' } }}></button>
