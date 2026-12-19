<script lang="ts">
	let win = $state(false);
	let doc = $state(false);
	let body = $state(false);
	let show = $state(true);
</script>

<svelte:window bind:focused={win} />
<svelte:document bind:focused={doc} />
<svelte:body bind:focused={body} />

<output>{win} {doc} {body}</output>
<button onfocus={(e) => (e.currentTarget.dataset.body = String(body))}>outside</button>
{#if show}
	<iframe title="child" srcdoc="<button>inside</button>"></iframe>
{/if}
<button tabindex="-1" onclick={() => (show = false)}>remove</button>
