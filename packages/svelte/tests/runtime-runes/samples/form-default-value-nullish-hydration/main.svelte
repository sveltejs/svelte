<script lang="ts">
	import { onMount } from 'svelte';

	let value = $state('Vacuum');
	let touched = $state(0);
	let late: string | undefined = $state();
	const rest = {};

	const get = () => value;
	const set = (next: string) => {
		touched += 1;
		value = next.toLowerCase();
	};

	onMount(() => {
		late = 'late';
	});
</script>

<form>
	<input {...{ defaultValue: undefined }} bind:value={get, set} />
	<input {...{ defaultValue: null }} bind:value={get, set} />
	<input defaultValue={undefined} bind:value={get, set} />
	<input defaultValue={undefined} {...rest} bind:value={get, set} />
	<input {...rest} defaultValue={null} bind:value={get, set} />
	<input {value} defaultValue={undefined} />
	<input value={'Vacuum'} defaultValue={undefined} />
	<input value={'Vacuum'} defaultValue={null} />
	<input value="Vacuum" defaultValue={undefined} />
	<input {...{ defaultValue: undefined }} {value} />
	<input {...{ defaultValue: null }} {value} />
	<svelte:element this={'input'} {...{ defaultValue: undefined }} {value} />
</form>

<form>
	<input {...{ defaultValue: late }} bind:value={get, set} />
	<input defaultValue={late} bind:value={get, set} />
	<input defaultValue={late} {...rest} bind:value={get, set} />
	<input {value} defaultValue={late} />
</form>

<p>{value} {touched}</p>
