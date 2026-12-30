<script>
	let { active, enabled, tag } = $props();
</script>

<div class="card" class:active class:disabled={!enabled}></div>
<svelte:element this={tag} class:is-active={active} />

<!-- svelte-ignore class_directive_deprecated -->
<div class:active></div>
<div class={['card', { active, disabled: !enabled }]}></div>
