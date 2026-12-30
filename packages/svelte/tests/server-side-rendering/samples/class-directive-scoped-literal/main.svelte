<script lang="ts">
	let active = $state(true);
</script>

<p class={'a'} class:active>expression</p>
<p class="{'a'}" class:active>quoted expression</p>
<p class={''} class:active>empty string</p>
<svelte:element this={'p'} class={'a'} class:active>svelte:element</svelte:element>

<style>
	p {
		color: red;
	}
</style>
