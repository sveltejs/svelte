<a href="/" role="link">a link</a>
<article role="article"></article>
<aside role="complementary"></aside>
<body role="document"></body>
<button role="button">click me</button>
<datalist role="listbox"></datalist>
<dd role="definition"></dd>
<dfn role="term"></dfn>
<details role="group"></details>
<dialog role="dialog"></dialog>
<dt role="term"></dt>
<fieldset role="group"></fieldset>
<figure role="figure"></figure>
<form role="form" aria-label="a form">foo</form>
<form role="form">foo</form>
<h1 role="heading">heading</h1>
<h2 role="heading">heading</h2>
<h3 role="heading">heading</h3>
<h4 role="heading">heading</h4>
<h5 role="heading">heading</h5>
<h6 role="heading">heading</h6>
<hr role="separator" />
<!-- <li role="listitem" /> allowed since CSS list-style none removes semantic meaning and role brings it back -->
<link role="link" />
<main role="main"></main>
<!-- <menu role="list" /> allowed, same as ul/ol above -->
<nav role="navigation"></nav>
<!-- <ol role="list" /> allowed, see comment above -->
<optgroup role="group"></optgroup>
<option role="option"></option>
<output role="status"></output>
<progress role="progressbar"></progress>
<section role="region" aria-label="a region"></section>
<section role="region"></section>
<summary role="button"></summary>
<table role="table"></table>
<tbody role="rowgroup"></tbody>
<textarea role="textbox"></textarea>
<tfoot role="rowgroup"></tfoot>
<thead role="rowgroup"></thead>
<tr role="row"></tr>
<!--<ul role="list" /> allowed, see comment above -->

<!-- Tested header/footer not nested in section/article -->
<header role="banner"></header>
<footer role="contentinfo"></footer>

<!-- area with href has an implicit role of link -->
<area href="/" role="link" alt="foo" />
<!-- unnamed asides scoped to sectioning content have no implicit complementary role -->
<article><aside role="complementary"></aside></article>
<article><div><aside role="complementary"></aside></div></article>
<main><aside role="complementary"></aside></main>
<article><aside aria-label="Related" role="complementary"></aside></article>
<article><aside title="Related" role="complementary"></aside></article>
<article><aside aria-labelledby="related" role="complementary"></aside></article>
<span id="related">Related</span>

<!-- Allowed -->
<!-- menu has same interactive role exceptions as ul/ol -->
<menu role="menu"></menu>
<!-- area without href doesn't have a role of link, same as a without href -->
<area role="link" aria-label="foo" />

<!-- empty alt makes the img presentational, so role="img" is meaningful -->
<img alt="" role="img" />
<img alt="" role="presentation" />
<img alt="a sunset" role="img" />
<img alt="" role="none" />
<img alt=" " role="presentation" />
<img alt role="none" />
<img alt="" aria-label="Sunset" role="img" />
<img alt="" aria-labelledby="sunset" role="img" />
<img alt="" aria-label="Sunset" role="presentation" />
<img alt="" aria-labelledby="sunset" role="presentation" />
<!-- title is only used when there is no alt, so an empty alt img stays presentational even with a title -->
<img alt="" title="Sunset" role="presentation" />
<img alt="" title="Sunset" role="img" />
<span id="sunset">Sunset</span>

<!-- a spread can supply a non-empty alt or a name, so the implicit img role is uncertain -->
<img alt="" {...image} role="presentation" />
<img alt="" {...image} role="img" />
<img alt="Sunset" {...image} role="img" />
<!-- a non-empty alt after the spread still has the implicit img role -->
<img {...image} alt="Sunset" role="img" />
<!-- a whitespace only aria-label does not name an empty alt img, so it stays presentational -->
<img alt="" aria-label=" " role="img" />
<!-- an empty or whitespace only title or aria-label does not name a nested aside -->
<article title="News"><aside title="" role="complementary">Related posts</aside></article>
<article><aside title=" " role="complementary">Related</aside></article>
<article><aside title role="complementary">Related</aside></article>
<article><aside aria-label=" " role="complementary">Related</aside></article>
<!-- a dynamic title or aria-label can name the aside, so role="complementary" is still redundant -->
<article><aside title={label} role="complementary">Related</aside></article>
<article><aside aria-label={label} role="complementary">Related</aside></article>
