<a class="md:flex" href="/a.b" title="café" data-quote='say "hi"' data-path="a\b" a.b="1">link</a>
<p title="café noir" data-double='"a:b"' data-single="'a:b'" data-leading='"a:b'>text</p>

<style>
	[class~="md\:flex"] { color: green; }
	[class*='md\:'] { color: green; }
	[href="\/a\.b"] { color: green; }
	[href$=\.b] { color: green; }
	[title="caf\e9"] { color: green; }
	[title="\63 af\0000e9"] { color: green; }
	[title="ca\
fé"] { color: green; }
	[data-quote="say \"hi\""] { color: green; }
	[data-path="a\\b"] { color: green; }
	[a\.b="1"] { color: green; }
	[title="caf\e9 noir"] { color: green; }
	[data-double='"a\:b"'] { color: green; }
	[data-single="'a\:b'"] { color: green; }
	[data-leading='"a\:b'] { color: green; }

	[class~="md\:grid"] { color: red; }
	[title="\ffffff"] { color: red; }
</style>
