<input disabled />
<div class="a  b"></div>

<style>
	[disabled] { color: red; }
	[disabled=""] { color: green; }
	[disabled="disabled"] { color: blue; }
	[disabled*=""] { color: pink; }
	[disabled^=""] { color: cyan; }
	[disabled$=""] { color: yellow; }
	[disabled~=""] { color: orange; }
	[class~=""] { color: purple; }
	[class^=""] { color: black; }
</style>
