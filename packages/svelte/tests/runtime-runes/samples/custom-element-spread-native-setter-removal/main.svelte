<script module>
	if (!customElements.get('native-setter-element')) {
		customElements.define('native-setter-element', class extends HTMLElement {});
	}
</script>

<script>
	let edit = $state(true);
</script>

<native-setter-element {...edit ? { tabIndex: -1 } : {}}></native-setter-element>
<button onclick={() => (edit = false)}>done</button>
