<script>
	function fade() {
		return {
			duration: 50,
			css: (t) => `opacity: ${t}`
		};
	}

	function slide() {
		return {
			duration: 100,
			css: (t) => `overflow: hidden; opacity: ${t}`
		};
	}

	let visible = $state(false);
	let loading = $state(true);
</script>

<button onclick={() => (visible = !visible)}>toggle</button>
<button onclick={() => (loading = false)}>loaded</button>

{#if visible}
	<div transition:fade style:overflow-y={loading ? 'hidden' : null}>a</div>
	<div transition:slide style:overflow-y={loading ? 'hidden' : null}>b</div>
	<div transition:slide style:overflow-x="auto" style:overflow-y={loading ? 'clip' : 'scroll'}>c</div>
	<div transition:slide style:overflow-y|important={'auto'}>d</div>
	<div in:fade out:slide style:overflow-x="auto">e</div>
	<div out:slide style:overflow-x="auto">f</div>
	<div transition:slide style="--o: auto; overflow: var(--o); color: {loading ? 'red' : 'blue'}">g</div>
	<div transition:slide style="--o: auto; {loading ? '' : 'overflow: var(--o); overflow-y: scroll'}">h</div>
{/if}
