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

export const a11y_implicit_semantics = new Map([
	['a', 'link'],
	['area', 'link'],
	['article', 'article'],
	['aside', 'complementary'],
	['body', 'document'],
	['button', 'button'],
	['caption', 'caption'],
	['code', 'code'],
	['datalist', 'listbox'],
	['dd', 'definition'],
	['del', 'deletion'],
	['dfn', 'term'],
	['dialog', 'dialog'],
	['details', 'group'],
	['dt', 'term'],
	['em', 'emphasis'],
	['fieldset', 'group'],
	['figure', 'figure'],
	['form', 'form'],
	['h1', 'heading'],
	['h2', 'heading'],
	['h3', 'heading'],
	['h4', 'heading'],
	['h5', 'heading'],
	['h6', 'heading'],
	['hr', 'separator'],
	['img', 'img'],
	['ins', 'insertion'],
	['li', 'listitem'],
	['link', 'link'],
	['main', 'main'],
	['menu', 'list'],
	['meter', 'progressbar'],
	['nav', 'navigation'],
	['ol', 'list'],
	['option', 'option'],
	['optgroup', 'group'],
	['output', 'status'],
	['p', 'paragraph'],
	['progress', 'progressbar'],
	['section', 'region'],
	['strong', 'strong'],
	['sub', 'subscript'],
	['summary', 'button'],
	['sup', 'superscript'],
	['table', 'table'],
	['tbody', 'rowgroup'],
	['textarea', 'textbox'],
	['tfoot', 'rowgroup'],
	['thead', 'rowgroup'],
	['tr', 'row'],
	['ul', 'list']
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

// `<a>` and `<area>` are also interactive if they have an `href`
export const a11y_interactive_elements = new Set([
	'audio',
	'button',
	'canvas',
	'datalist',
	'dialog',
	'embed',
	'input',
	'menuitem',
	'option',
	'select',
	'summary',
	'td',
	'textarea',
	'th',
	'tr',
	'video'
]);

// `<section>` is also non-interactive if it is labelled
export const a11y_non_interactive_elements = new Set([
	'abbr',
	'address',
	'article',
	'aside',
	'blockquote',
	'br',
	'caption',
	'code',
	'dd',
	'del',
	'details',
	'dfn',
	'dir',
	'dl',
	'dt',
	'em',
	'fieldset',
	'figcaption',
	'figure',
	'footer',
	'form',
	'h1',
	'h2',
	'h3',
	'h4',
	'h5',
	'h6',
	'hr',
	'html',
	'img',
	'ins',
	'label',
	'legend',
	'li',
	'main',
	'mark',
	'marquee',
	'math',
	'menu',
	'meter',
	'nav',
	'ol',
	'optgroup',
	'output',
	'p',
	'pre',
	'progress',
	'ruby',
	'strong',
	'sub',
	'sup',
	'table',
	'tbody',
	'tfoot',
	'thead',
	'time',
	'ul'
]);

// `<input>`s that have a role natively, and so don't need its required ARIA properties
export const input_type_to_native_roles = new Map([
	['checkbox', ['checkbox', 'switch']],
	['radio', ['radio']],
	['range', ['slider']]
]);

export const presentation_roles = new Set(['presentation', 'none']);
