<script>
	import Button from './Button.svelte';
</script>

{#snippet content()}
	<strong>snippet</strong>
{/snippet}

<div>
	<Button class="x"><span>hi</span></Button>
	<Button class="x">{@render content()}</Button>
</div>

<div>
	<em>hi</em>
</div>

<style>
	:global(.x) > span { color: red; }
	:global(.x) > strong { color: red; }
	:global(.x) > em { color: red; }
</style>
