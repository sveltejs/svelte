<script>
	let override = false;
</script>

<div potato></div>
<a href="report.txt" {...{ download: 'ignored' }} download></a>
<div {...{ potato: 'ignored' }} potato data-explicit={true}></div>
<div potato {...{ potato: true }}></div>
<svg {...{}} constructor></svg>
<div {...{}} open></div>
<a {...{}} disabled></a>
<ul><li {...{}} selected></li></ul>
<svg {...{}} open></svg>
<math {...{}} open></math>
<details {...{}} open><summary>details</summary></details>
<button DISABLED {...(override ? { DISABLED: null } : {})}>button</button>
<input readonly {...(override ? { readonly: null } : {})} />
<a href="report.txt" DOWNLOAD {...(override ? { DOWNLOAD: null } : {})}>save</a>
<button on:click={() => override = !override}>toggle</button>
<div {...{}} readonly></div>
<a {...{}} DISABLED></a>
