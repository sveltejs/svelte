<script lang="ts">
	let value = $state('draft');

	if (!customElements.get('reset-on-connect')) {
		customElements.define(
			'reset-on-connect',
			class extends HTMLElement {
				connectedCallback() {
					this.querySelector('form')?.reset();
				}
			}
		);
	}
</script>

<reset-on-connect>
	<form><input defaultValue="initial" bind:value /></form>
</reset-on-connect>
<output>{value}</output>
