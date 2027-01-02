<script module>
	if (!customElements.get('camel-case-element')) {
		customElements.define(
			'camel-case-element',
			class extends HTMLElement {
				set accessKey(value) {
					this.textContent = value;
				}
			}
		);
	}
</script>

<script>
	let active = $state(true);
</script>

<camel-case-element {...active ? { accessKey: 'a', tabIndex: -1 } : {}}></camel-case-element>
<button onclick={() => (active = false)}>clear</button>
