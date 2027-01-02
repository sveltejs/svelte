<script lang="ts">
	const camera = typeof MediaStream !== 'undefined' ? new MediaStream() : null;
	const screen = typeof MediaStream !== 'undefined' ? new MediaStream() : null;
	let step = $state(0);
</script>

<button onclick={() => step++}>swap</button>

<video srcObject={camera} {...(step ? {} : { srcobject: screen })}></video>
<video srcObject={step ? null : camera} {...(step ? { srcobject: screen } : {})}></video>
<audio muted="" {...{ MUTED: step ? undefined : true }} title={String(step)}></audio>
<input type="checkbox" {...(step ? {} : { INDETERMINATE: true })} indeterminate={true} />
