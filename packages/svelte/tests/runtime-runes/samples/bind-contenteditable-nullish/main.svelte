<script lang="ts">
	let text = $state<string | null>('hello');
	let html = $state<string | undefined>('<b>hello</b>');
	let inner = $state<string | undefined>('hello');

	function clear() {
		text = null;
		html = inner = undefined;
	}
</script>

<div contenteditable="true" bind:textContent={text}></div>
<div contenteditable="true" bind:innerHTML={html}></div>
<div contenteditable="true" bind:innerText={inner}></div>
<button onclick={clear}>clear</button>
<output>{String(text)} {String(html)} {String(inner)}</output>
