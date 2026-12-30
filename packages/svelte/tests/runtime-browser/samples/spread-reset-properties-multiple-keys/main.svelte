<script>
	let video_overrides = $state.raw({ MUTED: false });
	let input_overrides = $state.raw({ INDETERMINATE: true });
	let string_props = $state.raw({ muted: 'false', MUTED: 'false' });
</script>

<button onclick={() => (video_overrides = {})}>remove video override</button>
<button onclick={() => (video_overrides = { MUTED: false })}>restore video override</button>
<button onclick={() => (input_overrides = {})}>remove input override</button>
<button onclick={() => (input_overrides = { INDETERMINATE: true })}>restore input override</button>
<button onclick={() => (string_props = { muted: 'false' })}>drop uppercase</button>
<button onclick={() => (string_props = { muted: 'false', MUTED: 'false' })}>restore uppercase</button>

<video {...video_overrides} muted="false"></video>
<input {...input_overrides} type="checkbox" indeterminate="false" />
<video {...string_props}></video>
