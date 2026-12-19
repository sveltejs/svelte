<div><textarea autocomplete="OFF">Example</textarea></div>
<p text="Été">Example</p>

<style>
	:is(textarea, [autocomplete="off"]) { color: red; }
	textarea { color: blue; }

	div:has(textarea, :is([autocomplete="off"])) { background: red; }
	div:has(textarea) { background: blue; }

	:is(p, [text="été"]) { color: red; }
	p { color: blue; }
</style>
