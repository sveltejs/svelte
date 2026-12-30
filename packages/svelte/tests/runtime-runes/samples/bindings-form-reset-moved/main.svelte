<script lang="ts">
	let value = $state('initial');
	let host: HTMLElement;
</script>

<div bind:this={host}></div>

<form {@attach (form) => host.attachShadow({ mode: 'open' }).append(form)}>
	<input defaultValue="initial" bind:value />
</form>

<output>{value}</output>
