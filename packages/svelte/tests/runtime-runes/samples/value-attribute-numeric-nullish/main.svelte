<script lang="ts">
	let value: number | null | undefined = $state(null);
</script>

<button onclick={() => (value = 2)}>2</button>
<button onclick={() => (value = null)}>null</button>
<button onclick={() => (value = undefined)}>undefined</button>

<progress {value} max="4"></progress>
<progress {...{ value }} max="4"></progress>
<svelte:element this={'progress'} {value} max="4"></svelte:element>

<meter {value} max="4"></meter>
<meter {...{ value }} max="4"></meter>

<ol>
	<li {value}>a</li>
	<li {...{ value }}>b</li>
</ol>
