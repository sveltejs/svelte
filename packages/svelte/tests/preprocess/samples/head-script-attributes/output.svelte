<script>
	const src = '/widget.js';
	const base = "/assets";
	let node;
	function ready() {}
	function track() {}
</script>

<svelte:head>
	<script src={src} defer></script>
	<script src={base}/widget.js on:load|once={() => ready()} defer></script>
	<script {src} on:load={ready} on:load={track} bind:this={node} defer></script>
	<script {src} on:load={()=>{ready()}} defer></script>
	<script {src} on:load={() => { ready(); }} defer></script>
	<script {src} on:load={() => { track({ text: '}' }); }} defer></script>
	<script {src} on:load="{() => track(">")}" defer></script>
	<script {src} {@attach ready} defer></script>
</svelte:head>
