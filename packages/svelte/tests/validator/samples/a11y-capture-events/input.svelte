<script>
	function noop() {}
</script>

<div role="button" tabindex="0" onclickcapture={noop}>Save</div>
<div role="button" tabindex="0" onclick={noop} onkeydowncapture={noop}>Save</div>
<button onmouseover={noop} onfocuscapture={noop}>Details</button>
