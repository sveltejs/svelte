<svelte:options customElement="custom-element" />

<script>
	const defaults = {
		onslotchange: () => $host().log('spread'),
		onslotchangecapture: () => $host().log('spread capture')
	};
</script>

<slot
	name="spread-first"
	{...defaults}
	onslotchange={() => $host().log('explicit')}
	onslotchangecapture={() => $host().log('explicit capture')}
/>
<slot
	name="spread-last"
	onslotchange={() => $host().log('explicit')}
	onslotchangecapture={() => $host().log('explicit capture')}
	{...defaults}
/>
