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
	Primary:disabled { opacity: 0.5; }
	Primary:disabled::before { content: "disabled"; }
	Primary:disabled span { letter-spacing: 3px; }
	section {
		Primary.large { margin-left: 17px; }
	}
	Primary {
		border-radius: 13px;
		&.large { padding-top: 19px; }
		strong { word-spacing: 5px; }
	}
	Shape { opacity: 0.6; }
</style>
