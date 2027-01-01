<script lang="ts">
	let attrs: Record<string, any> = $state({ autofocus: true });
	const rest = {};
	let direct = $state(false);
</script>

<button id="true" onclick={() => (attrs = { autofocus: true })}>true</button>
<button id="false" onclick={() => (attrs = { autofocus: false })}>false</button>
<button id="null" onclick={() => (attrs = { autofocus: null })}>null</button>
<button id="undefined" onclick={() => (attrs = { autofocus: undefined })}>undefined</button>
<button id="empty" onclick={() => (attrs = { autofocus: '' })}>empty</button>
<button id="remove" onclick={() => (attrs = {})}>remove</button>
<button id="direct" onclick={() => (direct = !direct)}>direct</button>

<output>
	<!-- svelte-ignore a11y_autofocus -->
	<input id="spread" {...attrs} />
	<!-- svelte-ignore a11y_autofocus -->
	<input id="initial" {...{ autofocus: false }} />
	<!-- svelte-ignore a11y_autofocus -->
	<input id="plain" autofocus={direct} />
	<!-- svelte-ignore a11y_autofocus -->
	<input id="empty-attr" autofocus="" {...rest} />
	<!-- svelte-ignore a11y_autofocus -->
	<input id="empty-spread" {...{ autofocus: '' }} />
</output>
