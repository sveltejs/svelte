<a class="md:flex" href="/a.b" title="café" data-quote='say "hi"' data-path="a\b" a.b="1">link</a>
<p title="café noir" data-double='"a:b"' data-single="'a:b'" data-leading='"a:b'>text</p>
<p data-size="2xl">text</p>
<p data-other-size="2">text</p>
<p data-invalid="&#xfffd;">text</p>
<p data-status="404 Not Found">text</p>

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
	[data-size=\32 xl] { color: green; }
	[data-size=\32 XL i] { color: green; }
	[data-status^=\34 04\ ] { color: green; }
	[data-status^="404\ "] { color: green; }
	[data-invalid="\0"] { color: green; }
	[data-invalid="\d800"] { color: green; }
	[data-invalid="\ffffff"] { color: green; }

	[class~="md\:grid"] { color: red; }
	[title="\ffffff"] { color: red; }
	[data-other-size=\32 xl] { color: red; }
</style>
