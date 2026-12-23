<script lang="ts">
	let { read }: { read: () => string } = $props();

	$effect.pre(() => () => console.log(read()));
</script>

<p>child</p>
