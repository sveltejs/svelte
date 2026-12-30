<script>
	let string_video_overrides = $state.raw({ MUTED: false });
	let empty_video_overrides = $state.raw({ MUTED: true });
	let checkbox_overrides = $state.raw({ INDETERMINATE: false });
</script>

<button
	onclick={() => {
		string_video_overrides = {};
		empty_video_overrides = {};
		checkbox_overrides = {};
	}}>remove</button
>
<button
	onclick={() => {
		string_video_overrides = { MUTED: false };
		empty_video_overrides = { MUTED: true };
		checkbox_overrides = { INDETERMINATE: false };
	}}>override</button
>

<video muted="false" {...string_video_overrides}></video>
<video muted="" {...empty_video_overrides}></video>
<input type="checkbox" indeterminate="false" {...checkbox_overrides} />
