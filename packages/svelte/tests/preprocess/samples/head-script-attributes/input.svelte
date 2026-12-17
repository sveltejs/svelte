<script>
	const src = '/widget.js';
	const base = "/assets";
	let node;
	function ready() {}
	function track() {}
</script>

<svelte:head>
	<script src={src}/>
	<script src={base}/widget.js on:load|once={() => ready()}></script>
	<script {src} on:load={ready} on:load={track} bind:this={node}></script>
	<script {src} on:load={()=>{ready()}}></script>
	<script {src} on:load={() => { ready(); }}></script>
	<script {src} on:load={() => { track({ text: '}' }); }}></script>
	<script {src} on:load="{() => track(">")}"></script>
	<script {src} {@attach ready}></script>
</svelte:head>
