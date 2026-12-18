<script lang="ts">
	let win = $state(false);
	let doc = $state(false);
	let body = $state(false);
</script>

<svelte:window bind:focused={win} />
<svelte:document bind:focused={doc} />
<svelte:body bind:focused={body} />

<output>{win} {doc} {body}</output>
<button>outside</button>
<iframe title="child" srcdoc="<button>inside</button>"></iframe>
