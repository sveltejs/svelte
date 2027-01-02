<script>
	import Child from './Child.svelte';

	let form = { currency: 'USD', prices: {} };
	let settings = { currency: 'USD' };
</script>

<!-- mutating `form` also invalidates `settings`, because the options depend on it -->
<select bind:value={form.currency}><option>{settings.currency}</option></select>
<Child bind:value={form.prices[settings.currency]} />
<p>select: {form.prices.USD}</p>
