<input autocomplete="ON" />
<my-label text="ΚΟΣΜΟΣ">ΚΟΣΜΟΣ</my-label>
<p text="Été" lang="EN">Été</p>

<style>
	input[autocomplete="on" I] { color: red; }
	my-label[text$="Σ"] { color: red; }
	p[text="été"] { color: blue; }
	p[lang="en" S] { color: blue; }
	span[class~="selected" I] { color: red; }
	:is([autocomplete="on"], [autocomplete="off"]) { color: blue; }
</style>

<!-- svelte-ignore class_directive_deprecated -->
<span class:Selected={true}></span>
