<svelte:options customElement={{ tag: 'custom-element', props: { enabled: { type: 'Boolean' } } }} />

<script>
	let { enabled = true } = $props();

	const attrs = $derived(
		enabled
			? {
					/** @param {Event} e */
					onslotchange(e) {
						$host().log(`slot ${this === e.currentTarget}`);
					},
					onslotchangecapture() {
						$host().log('slot capture');
					}
				}
			: {}
	);
</script>

<div onslotchange={() => $host().log('div')}>
	<slot {...attrs} />
	<slot name="direct" onslotchange={() => $host().log('direct')} />
</div>
