<Component>
	<div // preserve slot comment
		slot="default">content</div>
</Component>

<Component>
	<div // preserve following attribute
		slot="default" class="important"
	>content</div>
</Component>

<Component // preserve let comment
	let:value />

<Component>
	<div class=important slot="default"/* preserve trailing comment */>content</div>
</Component>
