<script lang="ts">
	let active = $state(true);
	const stream = typeof MediaStream !== 'undefined' ? new MediaStream() : null;
</script>

<button onclick={() => (active = !active)}>toggle</button>

<video {...(active ? { muted: true, srcObject: stream } : { muted: undefined })}></video>
<input type="checkbox" {...{ indeterminate: active ? true : null }} />
<audio {...(active ? { muted: '' } : {})}></audio>
