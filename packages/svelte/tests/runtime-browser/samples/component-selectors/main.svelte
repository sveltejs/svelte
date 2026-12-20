<script lang="ts">
	import Button from './Button.svelte';
	import Link from './Link.svelte';

	const UI = { Button };
</script>

<section>
	<Button class="big" id="first" />
	<Button disabled />
	<Link />
	<p>after</p>
	<UI.Button />
</section>

<style>
	Button + Button { margin-left: 10px; }
	Button ~ Link { margin-right: 20px; }
	Button:has(> :enabled) + Link { margin-bottom: 18px; }
	Link + p { margin-top: 30px; }
	Button {
		&.big { padding-left: 12px; }
		&#first { padding-right: 14px; }
		& + Link { margin-top: 24px; }
		&[disabled="true"] { padding-top: 16px; }
	}
	Button:not(.big) { opacity: 0.5; }
	Button:is(.big, .small) { opacity: 0.75; }
	:is(Button, Link) { letter-spacing: 2px; }
	:is(Button, Link) > * > strong { padding-bottom: 21px; }
	:where(Button, Link) strong { margin-left: 23px; }
	:where(Button, Link) { word-spacing: 3px; }
	section:has(> Button.big) { padding-bottom: 22px; }
	UI\.Button { margin-bottom: 40px; }
</style>
