/** @type {Record<string, string[]>} */
export const a11y_required_attributes = {
	a: ['href'],
	area: ['alt', 'aria-label', 'aria-labelledby'],
	// html-has-lang
	html: ['lang'],
	// iframe-has-title
	iframe: ['title'],
	img: ['alt'],
	object: ['title', 'aria-label', 'aria-labelledby']
};

export const a11y_distracting_elements = ['blink', 'marquee'];

export const a11y_labelable = [
	'button',
	'input',
	'keygen',
	'meter',
	'output',
	'progress',
	'select',
	'textarea'
];

export const a11y_recommended_interactive_handlers = [
	'click',
	'mousedown',
	'mouseup',
	'keypress',
	'keydown',
	'keyup'
];

export const a11y_interactive_handlers =
	/* @__PURE__ */ a11y_recommended_interactive_handlers.concat([
		// Click events
		'contextmenu',
		'dblclick',
		'drag',
		'dragend',
		'dragenter',
		'dragexit',
		'dragleave',
		'dragover',
		'dragstart',
		'drop',
		'mouseenter',
		'mouseleave',
		'mousemove',
		'mouseout',
		'mouseover',
		// Pointer events
		'pointerdown',
		'pointerup',
		'pointermove',
		'pointerenter',
		'pointerleave',
		'pointerover',
		'pointerout',
		'pointercancel',
		// Touch events
		'touchstart',
		'touchend',
		'touchmove',
		'touchcancel'
	]);

export const a11y_nested_implicit_semantics = new Map([
	['header', 'banner'],
	['footer', 'contentinfo']
]);

/**
 * What each element is. `kind` is only given when the role doesn't decide it.
 * `<a>` and `<area>` are interactive with an `href`, `<section>` is non-interactive with a label
 * @type {Map<string, { role?: string, kind?: 'interactive' | 'non-interactive' | 'static' }>}
 */
export const a11y_elements = new Map([
	['a', { role: 'link', kind: 'static' }],
	['abbr', { kind: 'non-interactive' }],
	['address', { kind: 'non-interactive' }],
	['area', { role: 'link', kind: 'static' }],
	['article', { role: 'article' }],
	['aside', { role: 'complementary' }],
	['audio', { kind: 'interactive' }],
	['blockquote', { kind: 'non-interactive' }],
	['body', { role: 'document', kind: 'static' }],
	['br', { kind: 'non-interactive' }],
	['button', { role: 'button' }],
	['canvas', { kind: 'interactive' }],
	['caption', { role: 'caption' }],
	['code', { role: 'code' }],
	['datalist', { role: 'listbox' }],
	['dd', { role: 'definition' }],
	['del', { role: 'deletion' }],
	['details', { role: 'group' }],
	['dfn', { role: 'term' }],
	['dialog', { role: 'dialog' }],
	['dir', { kind: 'non-interactive' }],
	['dl', { kind: 'non-interactive' }],
	['dt', { role: 'term' }],
	['em', { role: 'emphasis' }],
	['embed', { kind: 'interactive' }],
	['fieldset', { role: 'group' }],
	['figcaption', { kind: 'non-interactive' }],
	['figure', { role: 'figure' }],
	['footer', { kind: 'non-interactive' }],
	['form', { role: 'form' }],
	['h1', { role: 'heading' }],
	['h2', { role: 'heading' }],
	['h3', { role: 'heading' }],
	['h4', { role: 'heading' }],
	['h5', { role: 'heading' }],
	['h6', { role: 'heading' }],
	['hr', { role: 'separator' }],
	['html', { kind: 'non-interactive' }],
	['img', { role: 'img' }],
	['input', { kind: 'interactive' }],
	['ins', { role: 'insertion' }],
	['label', { kind: 'non-interactive' }],
	['legend', { kind: 'non-interactive' }],
	['li', { role: 'listitem' }],
	['link', { role: 'link', kind: 'static' }],
	['main', { role: 'main' }],
	['mark', { kind: 'non-interactive' }],
	['marquee', { kind: 'non-interactive' }],
	['math', { kind: 'non-interactive' }],
	['menu', { role: 'list' }],
	['menuitem', { kind: 'interactive' }],
	['meter', { role: 'progressbar' }],
	['nav', { role: 'navigation' }],
	['ol', { role: 'list' }],
	['optgroup', { role: 'group' }],
	['option', { role: 'option' }],
	['output', { role: 'status' }],
	['p', { role: 'paragraph' }],
	['pre', { kind: 'non-interactive' }],
	['progress', { role: 'progressbar' }],
	['ruby', { kind: 'non-interactive' }],
	['section', { role: 'region', kind: 'static' }],
	['select', { kind: 'interactive' }],
	['strong', { role: 'strong' }],
	['sub', { role: 'subscript' }],
	['summary', { role: 'button' }],
	['sup', { role: 'superscript' }],
	['table', { role: 'table' }],
	['tbody', { role: 'rowgroup' }],
	['td', { kind: 'interactive' }],
	['textarea', { role: 'textbox' }],
	['tfoot', { role: 'rowgroup' }],
	['th', { kind: 'interactive' }],
	['thead', { role: 'rowgroup' }],
	['time', { kind: 'non-interactive' }],
	['tr', { role: 'row' }],
	['ul', { role: 'list' }],
	['video', { kind: 'interactive' }]
]);

export const menuitem_type_to_implicit_role = new Map([
	['command', 'menuitem'],
	['checkbox', 'menuitemcheckbox'],
	['radio', 'menuitemradio']
]);

export const input_type_to_implicit_role = new Map([
	['button', 'button'],
	['image', 'button'],
	['reset', 'button'],
	['submit', 'button'],
	['checkbox', 'checkbox'],
	['radio', 'radio'],
	['range', 'slider'],
	['number', 'spinbutton'],
	['email', 'textbox'],
	['search', 'searchbox'],
	['tel', 'textbox'],
	['text', 'textbox'],
	['url', 'textbox']
]);

const list_roles = ['listbox', 'menu', 'menubar', 'radiogroup', 'tablist', 'tree', 'treegrid'];

/**
 * Exceptions to the rule which follows common A11y conventions
 * TODO make this configurable by the user
 * @type {Record<string, string[]>}
 */
export const a11y_non_interactive_element_to_interactive_role_exceptions = {
	ul: list_roles,
	ol: list_roles,
	menu: list_roles,
	li: ['menuitem', 'option', 'row', 'tab', 'treeitem'],
	table: ['grid'],
	td: ['gridcell'],
	fieldset: ['radiogroup', 'presentation']
};

/**
 * Interactive elements that may take a non-interactive role.
 * A focusable `separator` (e.g. a splitter handle) is a widget, and ARIA in HTML
 * allows `role="separator"` on `button`: https://github.com/w3c/html-aria/pull/488
 * @type {Record<string, string[]>}
 */
export const a11y_interactive_element_to_noninteractive_role_exceptions = {
	button: ['separator']
};

// https://html.spec.whatwg.org/multipage/form-control-infrastructure.html#autofilling-form-controls:-the-autocomplete-attribute
export const address_type_tokens = ['shipping', 'billing'];

export const autofill_field_name_tokens = [
	'',
	'on',
	'off',
	'name',
	'honorific-prefix',
	'given-name',
	'additional-name',
	'family-name',
	'honorific-suffix',
	'nickname',
	'username',
	'new-password',
	'current-password',
	'one-time-code',
	'organization-title',
	'organization',
	'street-address',
	'address-line1',
	'address-line2',
	'address-line3',
	'address-level4',
	'address-level3',
	'address-level2',
	'address-level1',
	'country',
	'country-name',
	'postal-code',
	'cc-name',
	'cc-given-name',
	'cc-additional-name',
	'cc-family-name',
	'cc-number',
	'cc-exp',
	'cc-exp-month',
	'cc-exp-year',
	'cc-csc',
	'cc-type',
	'transaction-currency',
	'transaction-amount',
	'language',
	'bday',
	'bday-day',
	'bday-month',
	'bday-year',
	'sex',
	'url',
	'photo'
];

export const contact_type_tokens = ['home', 'work', 'mobile', 'fax', 'pager'];

export const autofill_contact_field_name_tokens = [
	'tel',
	'tel-country-code',
	'tel-national',
	'tel-area-code',
	'tel-local',
	'tel-local-prefix',
	'tel-local-suffix',
	'tel-extension',
	'email',
	'impp'
];

export const invisible_elements = ['meta', 'html', 'script', 'style'];

// `<input>`s that have a role natively, and so don't need its required ARIA properties
export const input_type_to_native_roles = new Map([
	['checkbox', ['checkbox', 'switch']],
	['radio', ['radio']],
	['range', ['slider']]
]);

export const presentation_roles = new Set(['presentation', 'none']);
