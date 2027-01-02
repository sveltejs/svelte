<script lang="ts">
	import Child from './Child.svelte';

	let config = $state<{ ref?: HTMLDivElement | null; tag?: string }>({ tag: 'a' });
	let form = $state<{ value?: string; tick?: number }>({ tick: 0 });
	let external_ref = $state<HTMLDivElement>();
</script>

<div bind:this={external_ref} data-external></div>

<Child ref={config.ref} value={form.value} />

<button class="replace-config" onclick={() => (config = { tag: 'b' })}>replace config</button>
<button class="set-config-ref" onclick={() => (config = { ref: external_ref, tag: 'c' })}
	>set config ref</button
>
<button class="clear-config-ref" onclick={() => (config = { tag: 'd' })}>clear config ref</button>

<button class="replace-form" onclick={() => (form = { tick: (form.tick ?? 0) + 1 })}
	>replace form</button
>
<button class="set-form-value" onclick={() => (form = { value: 'server', tick: 1 })}
	>set form value</button
>
<button class="clear-form-value" onclick={() => (form = { tick: 2 })}>clear form value</button>
