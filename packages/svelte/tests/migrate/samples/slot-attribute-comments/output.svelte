<Component>
	<div // preserve slot comment
>content</div>
</Component>

<Component>
	<div // preserve following attribute
 class="important"
	>content</div>
</Component>

<Component // preserve let comment
 />

<Component>
	<div class=important /* preserve trailing comment */>content</div>
</Component>
