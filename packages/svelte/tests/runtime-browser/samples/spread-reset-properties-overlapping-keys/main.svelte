<script>
	const camera = new MediaStream();
	const screen = new MediaStream();

	let overlapping = $state.raw({ MUTED: true, muted: 'false', Muted: false });
	let stream_props = $state.raw({ srcObject: camera, srcobject: screen });
</script>

<button onclick={() => (overlapping = { MUTED: true, muted: 'false' })}>drop last key</button>
<button onclick={() => (overlapping = { MUTED: true, muted: 'false', Muted: false })}>restore last key</button>
<button onclick={() => (stream_props = { srcObject: camera })}>drop stream override</button>
<button onclick={() => (stream_props = { srcObject: camera, srcobject: screen })}>restore stream override</button>

<video {...overlapping}></video>
<video {...stream_props}></video>
