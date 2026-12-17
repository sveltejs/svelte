<script lang="ts">
	function attach(node: HTMLMetaElement) {
		return () => {
			console.log(node.isConnected);
			node.remove();
		};
	}
</script>

<svelte:head>
	<meta name="one" {@attach attach} />
	<meta name="two" />
</svelte:head>

<p>body</p>
