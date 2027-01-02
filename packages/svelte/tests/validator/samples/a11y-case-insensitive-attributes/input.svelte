<!-- INVALID -->
<input TYPE="text" aria-checked="true" />
<input type="TEXT" aria-checked="true" />
<input type="TEXT" ARIA-CHECKED="true" />
<input TYPE="TEXT" ARIA-CHECKED="true" />
<!-- both should only report `a11y_no_redundant_roles`, not `a11y_role_has_required_aria_props` -->
<input type="checkbox" role="checkbox" />
<input type="CHECKBOX" role="checkbox" />
<input type="IMAGE" />

<!-- VALID -->
<input TYPE="text" aria-label="label" />
<input type="TEXT" ARIA-LABEL="label" />
<input type="HIDDEN" onclick={() => {}} />
<video SRC="movie.mp4"><track KIND="captions" /></video>
<button><img ALT="meaningful" /></button>
<button><span POPOVER>popover content</span></button>
