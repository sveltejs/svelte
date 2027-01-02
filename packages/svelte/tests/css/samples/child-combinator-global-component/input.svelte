<script>
	import Button from './Button.svelte';
</script>

{#snippet content()}
	<strong>snippet</strong>
{/snippet}

<div>
	<Button class="x"><span>hi</span></Button>
	<Button class="x">{@render content()}</Button>
	<Button class="x" {content} />
	<Button class="x">{#snippet children()}<i>hi</i>{/snippet}</Button>
</div>

<div>
	<em>hi</em>
</div>

<style>
	:global(.x) > span { color: red; }
	:global(.x) > strong { color: red; }
	:global(.x) > em { color: red; }
	:global(.x) > i { color: red; }
</style>
