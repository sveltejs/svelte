<script lang="ts">
	let { id, disable_in_capture = false }: { id: string; disable_in_capture?: boolean } = $props();
	let count = $state(0);
</script>

<button type="button" {id} onclickcapture={(event) => {
	if (disable_in_capture) event.currentTarget.disabled = true;
}} onclick={() => count += 1}><span>inner</span></button>
<output id={id + '-count'}>{count}</output>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div onmousemove={() => {}} onkeydown={() => {}}>unrelated delegated mousemove</div>
