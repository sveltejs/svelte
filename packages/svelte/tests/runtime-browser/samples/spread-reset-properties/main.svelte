<script>
	const stream = new MediaStream();
	const other_stream = new MediaStream();

	const media = { muted: true, srcObject: stream };
	const checkbox = { indeterminate: true };

	let props = $state.raw({ media, checkbox });
</script>

<button
	onclick={() =>
		(props = {
			media: { muted: null, srcObject: null },
			checkbox: { indeterminate: null }
		})}>null</button
>
<button
	onclick={() =>
		(props = {
			media: { muted: undefined, srcObject: undefined },
			checkbox: { indeterminate: undefined }
		})}>undefined</button
>
<button onclick={() => (props = { media: {}, checkbox: {} })}>omit</button>
<button onclick={() => (props = { media, checkbox })}>set</button>
<button
	onclick={() =>
		(props = {
			media: { MUTED: true, srcobject: other_stream },
			checkbox: { Indeterminate: true }
		})}>other casing</button
>

<video {...props.media}></video>
<svelte:element this={'audio'} {...props.media}></svelte:element>
<input type="checkbox" {...props.checkbox} />
