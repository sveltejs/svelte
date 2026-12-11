<svelte:options customElement="custom-element" />

<i></i>
<slot name="first" />
<slot />
<b></b>

<style>
	::slotted(span) {
		border-top: 3px solid;
	}

	i + slot[name='first']::slotted(span) {
		border-left: 5px solid;
	}
	i + b {
		border-right: 7px solid;
	}
</style>
