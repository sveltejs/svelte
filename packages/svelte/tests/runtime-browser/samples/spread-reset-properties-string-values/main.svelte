<script lang="ts">
	let active = $state(true);
</script>

<button onclick={() => (active = !active)}>toggle overrides</button>

<video muted="false" {...(active ? { MUTED: false } : {})}></video>
<video {...(active ? { MUTED: false } : {})} muted="false"></video>
<video muted="" {...(active ? { MUTED: true } : {})}></video>
<video {...{ muted: 'false', ...(active ? { MUTED: 'false' } : {}) }}></video>
<video {...{ MUTED: true, muted: 'false', ...(active ? { Muted: false } : {}) }}></video>

<input type="checkbox" indeterminate="false" {...(active ? { INDETERMINATE: false } : {})} />
<input {...(active ? { INDETERMINATE: true } : {})} type="checkbox" indeterminate="false" />
