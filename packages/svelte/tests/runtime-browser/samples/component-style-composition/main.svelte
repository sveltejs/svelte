<script lang="ts">
	import Primary from './Primary.svelte';
	import Shape from './Shape.svelte';
</script>

<section>
	<Primary class="large" />
	<Primary />
</section>
<svg><Shape /></svg>

<style>
	Primary { padding: 11px; }
	Primary > :disabled { opacity: 0.5; }
	Primary > :disabled::before { content: "disabled"; }
	Primary > :disabled span { letter-spacing: 3px; }
	Primary > strong { outline-offset: 23px; }
	Primary > * { flex-grow: 4; }
	Primary > [data-dragging] { padding-left: 4px; }
	Primary > :disabled > strong { margin-bottom: 8px; }
	Primary > * > span { padding-left: 6px; }
	Primary > :disabled { & > span { margin-top: 12px; } }
	Primary:first-child { margin-right: 9px; }
	Primary:last-child { margin-right: 15px; }
	Primary:nth-child(even) > :disabled { margin-bottom: 27px; }
	Primary:not(:first-child) { border-top-width: 6px; }
	Primary:only-child { opacity: 0.1; }
	section {
		Primary.large { margin-left: 17px; }
	}
	Primary {
		border-radius: 13px;
		&.large { padding-top: 19px; }
		strong { word-spacing: 5px; }
		& > strong { margin-top: 7px; }
		> strong { margin-bottom: 5px; }
		&:nth-last-child(2) { border-bottom-width: 8px; }
	}
	Shape:only-child { opacity: 0.6; }
</style>
