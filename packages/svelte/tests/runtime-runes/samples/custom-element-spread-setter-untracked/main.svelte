<script module>
	if (!customElements.get('render-callback-element')) {
		customElements.define(
			'render-callback-element',
			class extends HTMLElement {
				set chartData(data) {
					this.textContent = data.label;
					data.onRender();
				}
			}
		);
	}
</script>

<script>
	let renders = $state(0);
	let name = $state('first');

	function record() {
		renders++;
	}
</script>

<render-callback-element {...{ chartData: { label: name, onRender: record } }}
></render-callback-element>
<output>{renders}</output>
<button onclick={() => (name = 'second')}>change</button>
