<script lang="ts">
	let key = $state(0);
	let string_override = $state<{ muted?: string }>({ muted: '' });
	let false_override = $state<{ muted?: boolean }>({ muted: false });
	const props = { muted: false };
	const controls = { controls: true };
	const locked = { is: 'locked-video' };
	const tag = 'video';

	if (!customElements.get('locked-video')) {
		customElements.define(
			'locked-video',
			class extends HTMLVideoElement {
				get muted() {
					return this.defaultMuted;
				}
			},
			{ extends: 'video' }
		);
	}
</script>

<button onclick={() => key++}>Remount</button>
<button
	onclick={() => {
		string_override = {};
		false_override = {};
	}}>Remove overrides</button
>

{#key key}
	<audio muted="muted"></audio>
	<video {...props} muted></video>
	<svelte:element this={tag} muted></svelte:element>
	<video muted {...props}></video>
	<video muted {...controls}></video>
	<audio muted="" {...controls}></audio>
	<!-- svelte-ignore attribute_avoid_is -->
	<video is="locked-video" {...controls} muted=""></video>
	<audio muted="muted" {...string_override}></audio>
	<video MUTED="" {...false_override}></video>
	<video {...locked} muted=""></video>
{/key}
