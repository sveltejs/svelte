<script module>
	if (!customElements.get('native-override-element')) {
		customElements.define(
			'native-override-element',
			class extends HTMLElement {
				inner = document.createElement('input');

				set accessKey(value) {
					this.inner.accessKey = value;
				}
			}
		);

		customElements.define(
			'native-override-button',
			class extends HTMLButtonElement {
				inner = document.createElement('input');

				set accessKey(value) {
					this.inner.accessKey = value;
				}
			},
			{ extends: 'button' }
		);
	}
</script>

<native-override-element {...{ accessKey: 'a', tabIndex: -1 }}></native-override-element>
<button is="native-override-button" {...{ accessKey: 'b', tabIndex: -1 }}></button>
