<script lang="ts">
	let key = $state(0);
	const props = { muted: false };
	const controls = { controls: true };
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

{#key key}
	<audio muted="muted"></audio>
	<video {...props} muted></video>
	<svelte:element this={tag} muted></svelte:element>
	<video muted {...props}></video>
	<video muted {...controls}></video>
	<audio muted="" {...controls}></audio>
	<video is="locked-video" {...controls} muted=""></video>
{/key}
