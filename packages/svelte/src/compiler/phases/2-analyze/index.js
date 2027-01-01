/** @import * as ESTree from 'estree' */
/** @import { Binding, AST, ValidatedCompileOptions, ValidatedModuleCompileOptions } from '#compiler' */
/** @import { AnalysisState, Context, Visitors } from './types' */
/** @import { Analysis, ComponentAnalysis, Js, ReactiveStatement, Template } from '../types' */
/** @import { Scope } from '../scope.js' */
/** @import { RuneName } from '../../../utils.js' */
import { walk } from 'zimmerframe';
import { parse } from '../1-parse/acorn.js';
import * as e from '../../errors.js';
import * as w from '../../warnings.js';
import {
	extract_identifiers,
	has_await_expression,
	is_event_attribute,
	is_primitive,
	object,
	unwrap_pattern
} from '../../utils/ast.js';
import * as b from '#compiler/builders';
import { ScopeRoot, create_scopes, get_rune, set_scope } from '../scope.js';
import check_graph_for_cycles from '../../utils/check_graph_for_cycles.js';
import {
	create_attribute,
	get_state_field,
	is_component_node,
	is_custom_element_node
} from '../nodes.js';
import { analyze_css } from './css/css-analyze.js';
import { prune } from './css/css-prune.js';
import { hash, is_rune, is_derived_rune } from '../../../utils.js';
import { warn_unused } from './css/css-warn.js';
import { extract_svelte_ignore } from '../../utils/extract_svelte_ignore.js';
import { ignore_map, get_ignore_snapshot, pop_ignore, push_ignore } from '../../state.js';
import { ArrowFunctionExpression } from './visitors/ArrowFunctionExpression.js';
import { AssignmentExpression } from './visitors/AssignmentExpression.js';
import { AnimateDirective } from './visitors/AnimateDirective.js';
import { AttachTag } from './visitors/AttachTag.js';
import { Attribute } from './visitors/Attribute.js';
import { AwaitBlock } from './visitors/AwaitBlock.js';
import { AwaitExpression } from './visitors/AwaitExpression.js';
import { BindDirective } from './visitors/BindDirective.js';
import { CallExpression } from './visitors/CallExpression.js';
import { ClassBody } from './visitors/ClassBody.js';
import { ClassDeclaration } from './visitors/ClassDeclaration.js';
import { ClassDirective } from './visitors/ClassDirective.js';
import { Component } from './visitors/Component.js';
import { ConstTag } from './visitors/ConstTag.js';
import { DeclarationTag } from './visitors/DeclarationTag.js';
import { DebugTag } from './visitors/DebugTag.js';
import { EachBlock } from './visitors/EachBlock.js';
import { ExportDefaultDeclaration } from './visitors/ExportDefaultDeclaration.js';
import { ExportNamedDeclaration } from './visitors/ExportNamedDeclaration.js';
import { ExportSpecifier } from './visitors/ExportSpecifier.js';
import { ExpressionTag } from './visitors/ExpressionTag.js';
import { Fragment } from './visitors/Fragment.js';
import { FunctionDeclaration } from './visitors/FunctionDeclaration.js';
import { FunctionExpression } from './visitors/FunctionExpression.js';
import { HtmlTag } from './visitors/HtmlTag.js';
import { Identifier } from './visitors/Identifier.js';
import { IfBlock } from './visitors/IfBlock.js';
import { ImportDeclaration } from './visitors/ImportDeclaration.js';
import { KeyBlock } from './visitors/KeyBlock.js';
import { LabeledStatement } from './visitors/LabeledStatement.js';
import { LetDirective } from './visitors/LetDirective.js';
import { Literal } from './visitors/Literal.js';
import { MemberExpression } from './visitors/MemberExpression.js';
import { NewExpression } from './visitors/NewExpression.js';
import { OnDirective } from './visitors/OnDirective.js';
import { PropertyDefinition } from './visitors/PropertyDefinition.js';
import { RegularElement } from './visitors/RegularElement.js';
import { RenderTag } from './visitors/RenderTag.js';
import { SlotElement } from './visitors/SlotElement.js';
import { SnippetBlock } from './visitors/SnippetBlock.js';
import { SpreadAttribute } from './visitors/SpreadAttribute.js';
import { SpreadElement } from './visitors/SpreadElement.js';
import { StyleDirective } from './visitors/StyleDirective.js';
import { SvelteBody } from './visitors/SvelteBody.js';
import { SvelteComponent } from './visitors/SvelteComponent.js';
import { SvelteDocument } from './visitors/SvelteDocument.js';
import { SvelteElement } from './visitors/SvelteElement.js';
import { SvelteFragment } from './visitors/SvelteFragment.js';
import { SvelteHead } from './visitors/SvelteHead.js';
import { SvelteSelf } from './visitors/SvelteSelf.js';
import { SvelteWindow } from './visitors/SvelteWindow.js';
import { SvelteBoundary } from './visitors/SvelteBoundary.js';
import { TaggedTemplateExpression } from './visitors/TaggedTemplateExpression.js';
import { TemplateElement } from './visitors/TemplateElement.js';
import { Text } from './visitors/Text.js';
import { TitleElement } from './visitors/TitleElement.js';
import { TransitionDirective } from './visitors/TransitionDirective.js';
import { UpdateExpression } from './visitors/UpdateExpression.js';
import { UseDirective } from './visitors/UseDirective.js';
import { VariableDeclarator } from './visitors/VariableDeclarator.js';
import is_reference from 'is-reference';
import { validate_assignment } from './visitors/shared/utils.js';
import { mark_subtree_dynamic } from './visitors/shared/fragment.js';
import * as state from '../../state.js';

/**
 * @param {AST.Fragment['nodes']} nodes
 * @param {number} index
 * @param {boolean} runes
 * @param {number} [start]
 */
function get_template_ignores(nodes, index, runes, start) {
	const ignores = [];

	for (let i = index; i >= 0; i--) {
		const prev = nodes[i];

		// At the root, a gap means a <script>, <style> or <svelte:options> was removed.
		if (start !== undefined) {
			if (prev.end !== start) break;
			start = prev.start;
		}

		if (prev.type === 'Comment') {
			ignores.push(...extract_svelte_ignore(prev.start + 4 /* '<!--'.length */, prev.data, runes));
		} else if (prev.type !== 'Text') {
			break;
		}
	}

	return ignores;
}

/**
 * @param {ESTree.ForInStatement | ESTree.ForOfStatement} node
 * @param {Context} context
 */
function visit_for_loop(node, context) {
	const { state } = context;
	const is_await = node.type === 'ForOfStatement' && node.await;

	if (node.left.type !== 'VariableDeclaration') {
		for (const target of unwrap_pattern(node.left)) {
			validate_assignment(node, target, context);

			// Top-level `for await` already rewrites the target as an assignment.
			if (is_await && state.ast_type === 'instance' && state.function_depth === 1) continue;

			if (target.type === 'Identifier') {
				const binding = state.scope.get(target.name);
				if (binding) {
					// Don't inline a plain variable's initial value after the loop.
					binding.reassigned = true;
					state.analysis.loop_assignments.push([target, binding]);
				}
			} else if (
				target.property.type === 'PrivateIdentifier' &&
				get_state_field(state.state_fields, target)
			) {
				e.for_loop_invalid_assignment(target);
			}
		}
	}

	if (is_await) return AwaitExpression(node, context);
	context.next();
}

/** @param {Analysis} analysis */
function validate_loop_assignments(analysis) {
	// A function containing the loop can precede the declaration of its target.
	for (const [target, binding] of analysis.loop_assignments) {
		if (binding.kind !== 'normal' && binding.kind !== 'static' && binding.kind !== 'rest_prop') {
			e.for_loop_invalid_assignment(target);
		}
	}
}

/**
 * @type {Visitors}
 */
const visitors = {
	_(node, { state, next, path }) {
		const parent = path.at(-1);

		/** @type {string[]} */
		let ignores = [];

		if (parent?.type === 'Fragment' && node.type !== 'Comment' && node.type !== 'Text') {
			const idx = parent.nodes.indexOf(/** @type {any} */ (node));
			ignores = get_template_ignores(
				parent.nodes,
				idx - 1,
				state.analysis.runes,
				parent === state.analysis.template.ast ? parent.nodes[idx].start : undefined
			);
		} else {
			const comments = /** @type {any} */ (node).leadingComments;

			if (comments) {
				for (const comment of comments) {
					ignores.push(
						...extract_svelte_ignore(
							comment.start + (node.type === 'Program' ? '<!--'.length : '//'.length),
							comment.value,
							state.analysis.runes
						)
					);
				}
			}
		}

		if (ignores.length > 0) {
			push_ignore(ignores);
		}

		ignore_map.set(node, get_ignore_snapshot());

		const scope = state.scopes.get(node);
		next(scope !== undefined && scope !== state.scope ? { ...state, scope } : state);

		if (ignores.length > 0) {
			pop_ignore();
		}
	},
	AnimateDirective,
	ArrowFunctionExpression,
	AssignmentExpression,
	AttachTag,
	Attribute,
	AwaitBlock,
	AwaitExpression,
	BindDirective,
	CallExpression,
	ClassBody,
	ClassDeclaration,
	ClassDirective,
	Component,
	ConstTag,
	DeclarationTag,
	DebugTag,
	EachBlock,
	ExportDefaultDeclaration,
	ExportNamedDeclaration,
	ExportSpecifier,
	ExpressionTag,
	ForInStatement: visit_for_loop,
	ForOfStatement: visit_for_loop,
	Fragment,
	FunctionDeclaration,
	FunctionExpression,
	HtmlTag,
	Identifier,
	IfBlock,
	ImportDeclaration,
	KeyBlock,
	LabeledStatement,
	LetDirective,
	Literal,
	MemberExpression,
	NewExpression,
	OnDirective,
	PropertyDefinition,
	RegularElement,
	RenderTag,
	SlotElement,
	SnippetBlock,
	SpreadAttribute,
	SpreadElement,
	StyleDirective,
	SvelteBody,
	SvelteComponent,
	SvelteDocument,
	SvelteElement,
	SvelteFragment,
	SvelteHead,
	SvelteSelf,
	SvelteWindow,
	SvelteBoundary,
	TaggedTemplateExpression,
	TemplateElement,
	Text,
	TransitionDirective,
	TitleElement,
	UpdateExpression,
	UseDirective,
	VariableDeclarator
};

/**
 * @param {AST.Script | null} script
 * @param {ScopeRoot} root
 * @param {boolean} allow_reactive_declarations
 * @param {Scope | null} parent
 * @returns {Js}
 */
function js(script, root, allow_reactive_declarations, parent) {
	/** @type {ESTree.Program} */
	const ast = script?.content ?? {
		type: 'Program',
		sourceType: 'module',
		start: -1,
		end: -1,
		body: []
	};

	const { scope, scopes, has_await } = create_scopes(
		ast,
		root,
		allow_reactive_declarations,
		parent
	);

	return { ast, scope, scopes, has_await };
}

/**
 * @param {string} filename
 */
function get_component_name(filename) {
	const parts = filename.split(/[/\\]/);
	const basename = /** @type {string} */ (parts.pop());
	const last_dir = /** @type {string} */ (parts.at(-1));
	let name = basename.replace('.svelte', '');
	if (name === 'index' && last_dir && last_dir !== 'src') {
		name = last_dir;
	}
	return name[0].toUpperCase() + name.slice(1);
}

const RESERVED = ['$$props', '$$restProps', '$$slots'];

/**
 * @param {string} source
 * @param {ValidatedModuleCompileOptions} options
 * @returns {Analysis}
 */
export function analyze_module(source, options) {
	/** @type {AST.JSComment[]} */
	const comments = [];

	state.set_source(source);
	const ast = parse(source, comments, false, false);

	const { scope, scopes, has_await } = create_scopes(ast, new ScopeRoot(), false, null);

	for (const [name, references] of scope.references) {
		if (name[0] !== '$' || RESERVED.includes(name)) continue;
		if (name === '$' || name[1] === '$') {
			e.global_reference_invalid(references[0].node, { name });
		}

		const binding = scope.get(name.slice(1));

		if (binding !== null && !is_rune(name)) {
			e.store_invalid_subscription_module(references[0].node);
		}
	}

	/** @type {Analysis} */
	const analysis = {
		module: { ast, scope, scopes, has_await },
		name: options.filename,
		accessors: false,
		runes: true,
		immutable: true,
		tracing: false,
		async_deriveds: new Set(),
		comments,
		loop_assignments: [],
		classes: new Map()
	};

	state.adjust({
		dev: options.dev,
		rootDir: options.rootDir,
		runes: true
	});

	walk(
		/** @type {ESTree.Node} */ (ast),
		{
			scope,
			scopes,
			analysis: /** @type {ComponentAnalysis} */ (analysis),
			state_fields: null,
			ast_type: null,
			// TODO the following are not needed for modules, but we have to pass them in order to avoid type error,
			// and reducing the type would result in a lot of tedious type casts elsewhere - find a good solution one day
			component_slots: /** @type {Set<string>} */ (new Set()),
			expression: null,
			function_depth: 0,
			has_props_rune: false,
			options: /** @type {ValidatedCompileOptions} */ (options),
			fragment: null,
			parent_element: null,
			in_declaration_tag: false,
			declaration_tag_function_depth: -1,
			reactive_statement: null
		},
		visitors
	);

	validate_loop_assignments(analysis);
	return analysis;
}

/**
 * @param {AST.Root} root
 * @param {string} source
 * @param {ValidatedCompileOptions} options
 * @returns {ComponentAnalysis}
 */
export function analyze_component(root, source, options) {
	const scope_root = new ScopeRoot();

	const module = js(root.module, scope_root, false, null);
	const instance = js(root.instance, scope_root, true, module.scope);

	const { scope, scopes, has_await } = create_scopes(
		root.fragment,
		scope_root,
		false,
		instance.scope
	);

	/** @type {Template} */
	const template = { ast: root.fragment, scope, scopes };

	let synthetic_stores_legacy_check = [];

	const runes_option = options.runes?.({ filename: options.filename });

	// create synthetic bindings for store subscriptions
	for (const [name, references] of module.scope.references) {
		if (name[0] !== '$' || RESERVED.includes(name)) continue;
		if (name === '$' || name[1] === '$') {
			e.global_reference_invalid(references[0].node, { name });
		}

		const store_name = name.slice(1);
		const declaration = instance.scope.get(store_name);

		/** @type {RuneName | null} */
		let rune = null;

		if (declaration !== null && is_rune(name)) {
			for (const [declarator, bindings] of declaration.scope.declarators) {
				if (declarator.type === 'VariableDeclarator' && bindings.includes(declaration)) {
					rune = get_rune(declarator.init, instance.scope);
					break;
				}
			}
		}

		// If we're not in legacy mode through the compiler option, assume the user
		// is referencing a rune and not a global store.
		if (
			runes_option === false ||
			!is_rune(name) ||
			(declaration !== null &&
				// const state = $state(0) is valid
				(rune === null ||
					// rune-line names received as props are valid too (but we have to protect against $props as store)
					(store_name !== 'props' && rune === '$props')) &&
				// allow `import { derived } from 'svelte/store'` in the same file as `const x = $derived(..)` because one is not a subscription to the other
				!(
					name === '$derived' &&
					declaration.initial?.type === 'ImportDeclaration' &&
					declaration.initial.source.value === 'svelte/store'
				))
		) {
			// A store in the instance script can't shadow a rune in <script module>.
			// Keep module calls in the module scope so they still enable runes mode.
			const store_references = instance.scope.references.get(name) ?? [];
			if (store_references.length !== references.length) {
				const module_references = references.filter(({ path }) => path[0] === module.ast);
				for (const { node, path } of module_references) {
					/** @type {ESTree.Expression} */
					let callee = node;
					let ancestor_index = -1;
					let call = path.at(ancestor_index);
					while (
						runes_option !== false &&
						call?.type === 'MemberExpression' &&
						call.object === callee
					) {
						callee = call;
						call = path.at(--ancestor_index);
					}
					if (
						call?.type !== 'CallExpression' ||
						call.callee !== callee ||
						get_rune(call, module.scope) === null
					) {
						e.store_invalid_subscription(node);
					}
				}
				module.scope.references.set(name, module_references);
				if (store_references.length === 0) continue;
			} else {
				module.scope.references.delete(name);
			}

			let is_nested_store_subscription_node = undefined;
			search: for (const reference of store_references) {
				for (let i = reference.path.length - 1; i >= 0; i--) {
					const scope = scopes.get(reference.path[i]) || instance.scopes.get(reference.path[i]);
					if (scope) {
						const owner = scope?.owner(store_name);
						if (!!owner && owner !== module.scope && owner !== instance.scope) {
							is_nested_store_subscription_node = reference.node;
							break search;
						}
						break;
					}
				}
			}

			if (is_nested_store_subscription_node) {
				e.store_invalid_scoped_subscription(is_nested_store_subscription_node);
			}

			if (runes_option !== false) {
				if (declaration === null && /[a-z]/.test(store_name[0])) {
					e.global_reference_invalid(store_references[0].node, { name });
				} else if (declaration !== null && is_rune(name)) {
					for (const { node, path } of store_references) {
						if (path.at(-1)?.type === 'CallExpression') {
							w.store_rune_conflict(node, { name: store_name });
						}
					}
				}
			}

			// we push to the array because at this moment in time we can't be sure if we are in legacy
			// mode yet because we are still changing the module scope
			synthetic_stores_legacy_check.push(() => {
				// if we are creating a synthetic binding for a let declaration we should also declare
				// the declaration as state in case it's reassigned and we are not in runes mode (the function will
				// not be called if we are not in runes mode, that's why there's no !runes check here)
				if (
					declaration !== null &&
					declaration.kind === 'normal' &&
					declaration.declaration_kind === 'let' &&
					declaration.reassigned
				) {
					declaration.kind = 'state';
				}
			});

			const binding = instance.scope.declare(b.id(name), 'store_sub', 'synthetic');
			binding.references = store_references;
		}
	}

	const component_name = get_component_name(options.filename);

	const runes =
		runes_option ??
		(has_await || instance.has_await || Array.from(module.scope.references.keys()).some(is_rune));

	if (!runes) {
		for (let check of synthetic_stores_legacy_check) {
			check();
		}
	}

	const custom_element_from_option = options.customElement({ filename: options.filename });
	const css = options.css({ filename: options.filename });
	const custom_renderer = options.experimental.customRenderer({ filename: options.filename });

	// Injected styles are added to the document, which doesn't apply to components that use a
	// custom renderer (an actual renderer module, i.e. a string — `null` means the DOM): they are
	// never server-rendered and their nodes aren't in the document. An inherited `css: 'injected'`
	// (from the compiler options, which tools like vite-plugin-svelte set) is therefore ignored and
	// the CSS is returned as with `css: 'external'`; only an explicit `<svelte:options css="injected" />`
	// in such a component is an error
	const has_custom_renderer = typeof custom_renderer === 'string';

	if (has_custom_renderer) {
		const css_attribute = root.options?.attributes.find((attribute) => attribute.name === 'css');

		if (css_attribute) {
			e.incompatible_with_custom_renderer(css_attribute, { message: "`css: 'injected'`" });
		}
	}

	const custom_element = options.customElementOptions ?? custom_element_from_option;
	const is_custom_element = !!options.customElementOptions || custom_element_from_option;

	// `$`-prefixed names are reserved for internal bindings like `$`, `$$props` and `$$css`
	const name = module.scope.generate((options.name ?? component_name).replace(/^\$/, '_$'));

	state.adjust({
		component_name: name,
		dev: options.dev,
		rootDir: options.rootDir,
		runes,
		custom_renderer: custom_renderer
	});

	const props = module.scope.references.get('$$props')?.[0].node;
	const rest_props = module.scope.references.get('$$restProps')?.[0].node;

	// TODO remove all the ?? stuff, we don't need it now that we're validating the config
	/** @type {ComponentAnalysis} */
	const analysis = {
		name,
		root: scope_root,
		module,
		instance,
		template,
		comments: root.comments,
		elements: [],
		native_slots: [],
		runes,
		// Components without explicit legacy syntax may use runes from external modules.
		// We also check for reactive statements and exported `let`s below.
		maybe_runes: !runes && runes_option !== false && !props && !rest_props,
		tracing: false,
		loop_assignments: [],
		classes: new Map(),
		immutable: runes || options.immutable,
		exports: [],
		uses_props: false,
		props_id: null,
		uses_rest_props: false,
		uses_slots: false,
		uses_component_bindings: false,
		uses_render_tags: false,
		needs_context: false,
		needs_mutation_validation: false,
		needs_props: false,
		event_directive_node: null,
		uses_event_attributes: false,
		custom_element,
		inject_styles: (css === 'injected' && !has_custom_renderer) || is_custom_element,
		accessors:
			is_custom_element ||
			(runes ? false : !!options.accessors) ||
			// because $set method needs accessors
			options.compatibility?.componentApi === 4,
		reactive_statements: new Map(),
		binding_groups: new Map(),
		slot_names: new Map(),
		css: {
			ast: root.css,
			hash: root.css
				? options.cssHash({
						css: root.css.content.styles,
						filename: state.filename,
						name: component_name,
						hash
					})
				: '',
			keyframes: [],
			has_global: false
		},
		source,
		snippet_renderers: new Map(),
		snippets: new Set(),
		async_deriveds: new Set(),
		instance_body: {
			sync: [],
			async: [],
			declarations: [],
			hoisted: []
		}
	};

	/** @type {ESTree.ExportNamedDeclaration | ESTree.LabeledStatement | ESTree.Identifier | undefined} */
	let legacy_node;

	if (!runes) {
		// every exported `let` or `var` declaration becomes a prop, everything else becomes an export
		for (const node of instance.ast.body) {
			if (node.type === 'LabeledStatement') {
				analysis.maybe_runes = false;
				if (node.label.name === '$') legacy_node ??= node;
			}

			if (node.type !== 'ExportNamedDeclaration') continue;

			analysis.needs_props = true;

			if (node.declaration) {
				if (
					node.declaration.type === 'FunctionDeclaration' ||
					node.declaration.type === 'ClassDeclaration'
				) {
					analysis.exports.push({
						name: /** @type {import('estree').Identifier} */ (node.declaration.id).name,
						alias: null
					});
				} else if (node.declaration.type === 'VariableDeclaration') {
					if (node.declaration.kind === 'const') {
						for (const declarator of node.declaration.declarations) {
							for (const node of extract_identifiers(declarator.id)) {
								analysis.exports.push({ name: node.name, alias: null });
							}
						}
					} else {
						legacy_node ??= node;
						if (node.declaration.kind === 'let') analysis.maybe_runes = false;

						for (const declarator of node.declaration.declarations) {
							for (const id of extract_identifiers(declarator.id)) {
								const binding = /** @type {Binding} */ (instance.scope.get(id.name));
								binding.kind = 'bindable_prop';
							}
						}
					}
				}
			} else {
				for (const specifier of node.specifiers) {
					if (specifier.local.type !== 'Identifier') continue;

					const binding = instance.scope.get(specifier.local.name);
					if (binding?.declaration_kind === 'let') analysis.maybe_runes = false;
					if (specifier.exported.type !== 'Identifier') continue;

					if (
						binding &&
						(binding.declaration_kind === 'var' || binding.declaration_kind === 'let')
					) {
						legacy_node ??= node;
						binding.kind = 'bindable_prop';

						if (specifier.exported.name !== specifier.local.name) {
							binding.prop_alias = specifier.exported.name;
						}
					} else {
						analysis.exports.push({ name: specifier.local.name, alias: specifier.exported.name });
					}
				}
			}
		}

		// if reassigned/mutated bindings are referenced in `$:` blocks
		// or the template, turn them into state
		for (const binding of instance.scope.declarations.values()) {
			if (binding.kind !== 'normal') continue;

			for (const { node, path } of binding.references) {
				if (node === binding.node) continue;

				if (binding.updated) {
					if (
						path[path.length - 1].type === 'StyleDirective' ||
						path.some((node) => node.type === 'Fragment') ||
						(path[1].type === 'LabeledStatement' && path[1].label.name === '$')
					) {
						binding.kind = 'state';
					}
				}
			}
		}

		// more legacy nonsense: if an `each` binding is reassigned/mutated,
		// treat the expression as being mutated as well
		walk(/** @type {AST.SvelteNode} */ (template.ast), null, {
			EachBlock(node) {
				const scope = /** @type {Scope} */ (template.scopes.get(node));

				for (const binding of scope.declarations.values()) {
					if (binding.updated) {
						const state = { scope: /** @type {Scope} */ (scope.parent), scopes: template.scopes };

						walk(node.expression, state, {
							// @ts-expect-error
							_: set_scope,
							Identifier(node, context) {
								const parent = /** @type {ESTree.Expression} */ (context.path.at(-1));

								if (is_reference(node, parent)) {
									const binding = context.state.scope.get(node.name);

									if (
										binding &&
										binding.kind === 'normal' &&
										binding.declaration_kind !== 'import' &&
										binding.declaration_kind !== 'function'
									) {
										binding.kind = 'state';
										binding.mutated = true;
									}
								}
							}
						});

						break;
					}
				}
			}
		});
	}

	if (root.options) {
		const { start } = root.options;
		const { nodes } = root.fragment;
		const index = nodes.findIndex((node) => node.end === start);
		push_ignore(get_template_ignores(nodes, index, runes, start));

		for (const attribute of root.options.attributes) {
			if (attribute.name === 'accessors') {
				w.options_deprecated_accessors(attribute);
			}

			if (attribute.name === 'customElement' && !custom_element_from_option) {
				w.options_missing_custom_element(attribute);
			}

			if (attribute.name === 'immutable') {
				w.options_deprecated_immutable(attribute);
			}
		}

		pop_ignore();
	}

	calculate_blockers(instance, analysis);

	if (analysis.runes) {
		if (props) e.legacy_props_invalid(props);
		if (rest_props) e.legacy_rest_props_invalid(rest_props);

		for (const { ast, scope, scopes } of [module, instance, template]) {
			/** @type {AnalysisState} */
			const state = {
				scope,
				scopes,
				analysis,
				options,
				ast_type: ast === instance.ast ? 'instance' : ast === template.ast ? 'template' : 'module',
				fragment: ast === template.ast ? ast : null,
				parent_element: null,
				in_declaration_tag: false,
				declaration_tag_function_depth: -1,
				has_props_rune: false,
				component_slots: new Set(),
				expression: null,
				state_fields: null,
				function_depth: scope.function_depth,
				reactive_statement: null
			};

			walk(/** @type {AST.SvelteNode} */ (ast), state, visitors);
		}

		// warn on any nonstate declarations that are a) reassigned and b) referenced in the template
		for (const scope of [module.scope, instance.scope]) {
			for (const [name, binding] of scope.declarations) {
				if (binding.kind === 'normal' && binding.reassigned && is_referenced_in_template(binding)) {
					w.non_reactive_update(binding.node, { name });
				}
			}
		}
	} else {
		instance.scope.declare(b.id('$$props'), 'rest_prop', 'synthetic');
		instance.scope.declare(b.id('$$restProps'), 'rest_prop', 'synthetic');

		for (const { ast, scope, scopes } of [module, instance, template]) {
			/** @type {AnalysisState} */
			const state = {
				scope,
				scopes,
				analysis,
				options,
				fragment: ast === template.ast ? ast : null,
				parent_element: null,
				in_declaration_tag: false,
				declaration_tag_function_depth: -1,
				has_props_rune: false,
				ast_type: ast === instance.ast ? 'instance' : ast === template.ast ? 'template' : 'module',
				reactive_statement: null,
				component_slots: new Set(),
				expression: null,
				state_fields: null,
				function_depth: scope.function_depth
			};

			walk(/** @type {AST.SvelteNode} */ (ast), state, visitors);
		}

		// Prefer explicit legacy syntax over implicit reactivity, regardless of source order.
		for (const ref of [props, rest_props]) {
			if (ref && (ref.start ?? Infinity) < (legacy_node?.start ?? Infinity)) {
				legacy_node = ref;
			}
		}

		if (!legacy_node && !analysis.legacy_each_assignment && runes_option !== false) {
			// Only suggest `$state` for reassignments. Mutated properties may already be reactive.
			search: for (const scope of [instance.scope, module.scope]) {
				for (const [name, binding] of scope.declarations) {
					if (binding.kind !== 'state' || !binding.reassigned) continue;

					// The synthetic `$store` binding always belongs to the instance.
					const subscription = instance.scope.declarations.get(`$${name}`);
					if (
						is_referenced_in_template(binding) ||
						(subscription?.kind === 'store_sub' && is_referenced_in_template(subscription))
					) {
						legacy_node = binding.node;
						break search;
					}
				}
			}
		}

		for (const [name, binding] of instance.scope.declarations) {
			if (
				(binding.kind === 'prop' || binding.kind === 'bindable_prop') &&
				binding.node.name !== '$$props'
			) {
				const references = binding.references.filter(
					(r) => r.node !== binding.node && r.path.at(-1)?.type !== 'ExportSpecifier'
				);
				if (!references.length && !instance.scope.declarations.has(`$${name}`)) {
					w.export_let_unused(binding.node, { name });
				}
			}
		}

		if (runes_option === false) {
			const attribute = root.options?.attributes.find((a) => a.name === 'runes');
			if (attribute && root.options) {
				ignore_map.set(attribute, [get_options_ignores(root.fragment.nodes, root.options.start)]);
			}

			w.legacy_mode_deprecated(attribute ?? null, {
				suggestion: attribute
					? 'Remove `runes={false}` from `<svelte:options>`'
					: 'Remove the `runes: false` compiler option'
			});
		} else if (legacy_node?.type === 'LabeledStatement') {
			w.legacy_mode_deprecated(legacy_node, {
				suggestion: 'Replace `$:` statements with `$derived(...)` or `$effect(...)`'
			});
		} else if (legacy_node?.type === 'ExportNamedDeclaration') {
			w.legacy_mode_deprecated(legacy_node, {
				suggestion: 'Declare props with `$props()` instead of exporting variables'
			});
		} else if (legacy_node) {
			w.legacy_mode_deprecated(legacy_node, {
				suggestion:
					legacy_node === props || legacy_node === rest_props
						? `Replace \`${legacy_node.name}\` with \`$props()\``
						: `Declare \`${legacy_node.name}\` with \`$state(...)\` to make it reactive`
			});
		} else if (analysis.legacy_each_assignment) {
			w.legacy_mode_deprecated(analysis.legacy_each_assignment, {
				suggestion:
					'Assign or bind to the array by index (e.g. `items[i]`) instead of the each block argument'
			});
		}

		analysis.reactive_statements = order_reactive_statements(analysis.reactive_statements);
	}

	validate_loop_assignments(analysis);

	if (root.module) {
		const context = root.module.attributes.find((attribute) => attribute.name === 'context');
		if (context) {
			// The parser attaches the preceding comments to the script program.
			ignore_map.set(context, ignore_map.get(module.ast) ?? []);
			w.script_context_deprecated(context);
		}
	}

	for (const node of analysis.module.ast.body) {
		if (node.type === 'ExportNamedDeclaration' && node.specifiers !== null && node.source == null) {
			for (const specifier of node.specifiers) {
				if (specifier.local.type !== 'Identifier') continue;
				const name = specifier.local.name;
				const binding = analysis.module.scope.get(name);
				if (!binding) {
					if ([...analysis.snippets].find((snippet) => snippet.expression.name === name)) {
						e.snippet_invalid_export(specifier);
					} else {
						e.export_undefined(specifier, { name });
					}
				} else if (binding.initial?.type === 'SnippetBlock') {
					// If a snippet is exported, a consumer could only import this named export and not the default export (the component).
					// In this case we need to set hasGlobal of our output to true so that e.g. vite-plugin-svelte does not tell Vite to
					// tree-shake the CSS if the default export is not used.
					analysis.css.has_global = true;
				}
			}
		}
	}

	if (!analysis.custom_element) {
		for (const { node } of module.scope.references.get('$$slots') ?? []) {
			w.slots_deprecated(node);
		}
	}

	if (analysis.event_directive_node && analysis.uses_event_attributes) {
		e.mixed_event_handler_syntaxes(analysis.event_directive_node, {
			name: analysis.event_directive_node.name
		});
	}

	for (const [node, resolved] of analysis.snippet_renderers) {
		if (!resolved) {
			node.metadata.snippets = analysis.snippets;
		}

		for (const snippet of node.metadata.snippets) {
			snippet.metadata.sites.add(node);
		}
	}

	if (
		analysis.uses_render_tags &&
		(analysis.uses_slots || (!analysis.custom_element && analysis.slot_names.size > 0))
	) {
		const pos = analysis.slot_names.values().next().value ?? analysis.source.indexOf('$$slot');
		e.slot_snippet_conflict(pos);
	}

	if (analysis.css.ast) {
		analyze_css(analysis.css.ast, analysis);

		// mark nodes as scoped/unused/empty etc
		prune(analysis.css.ast, analysis.elements);
		// The default export can also be mounted as an ordinary component. Keep those
		// matches before considering the native slots created inside a shadow root.
		if (analysis.native_slots.length > 0) {
			for (const slot of analysis.native_slots) slot.metadata.native = true;
			prune(analysis.css.ast, analysis.native_slots);
		}

		const { comment } = analysis.css.ast.content;
		const should_ignore_unused =
			comment &&
			extract_svelte_ignore(comment.start, comment.data, analysis.runes).includes(
				'css_unused_selector'
			);

		if (!should_ignore_unused) {
			warn_unused(analysis.css.ast);
		}
	}

	for (const node of analysis.elements) {
		if (node.metadata.scoped && is_custom_element_node(node)) {
			mark_subtree_dynamic(node.metadata.path);
		}

		let has_class = false;
		let has_style = false;
		let has_spread = false;
		let has_class_directive = false;
		let has_style_directive = false;

		for (const attribute of node.attributes) {
			// The spread method appends the hash to the end of the class attribute on its own
			if (attribute.type === 'SpreadAttribute') {
				has_spread = true;
				break;
			} else if (attribute.type === 'Attribute') {
				has_class ||= attribute.name.toLowerCase() === 'class';
				has_style ||= attribute.name.toLowerCase() === 'style';
			} else if (attribute.type === 'ClassDirective') {
				has_class_directive = true;
			} else if (attribute.type === 'StyleDirective') {
				has_style_directive = true;
			}
		}

		// We need an empty class to generate the set_class() or class="" correctly
		if (!has_spread && !has_class && (node.metadata.scoped || has_class_directive)) {
			node.attributes.push(
				create_attribute('class', null, -1, -1, [
					{
						type: 'Text',
						data: '',
						raw: '',
						start: -1,
						end: -1
					}
				])
			);
		}

		// We need an empty style to generate the set_style() correctly
		if (!has_spread && !has_style && has_style_directive) {
			node.attributes.push(
				create_attribute('style', null, -1, -1, [
					{
						type: 'Text',
						data: '',
						raw: '',
						start: -1,
						end: -1
					}
				])
			);
		}
	}

	// TODO
	// analysis.stylesheet.warn_on_unused_selectors(analysis);

	return analysis;
}

/**
 * The parser removes `<svelte:options>` before the template walk records ignores.
 * Only consider adjacent comments, not ones before a removed script or style tag.
 * @param {AST.Fragment['nodes']} nodes
 * @param {number} start
 */
function get_options_ignores(nodes, start) {
	const ignores = [];
	for (let i = nodes.findLastIndex((node) => node.end === start); i >= 0; i--) {
		const prev = nodes[i];
		if (prev.end !== start) break;
		if (prev.type === 'Comment') {
			ignores.push(...extract_svelte_ignore(prev.start + 4, prev.data, false));
		} else if (prev.type !== 'Text' || prev.data.trim()) {
			break;
		}
		start = prev.start;
	}
	return new Set(ignores);
}

/**
 * Whether the template references this binding directly, without crossing a function boundary.
 * @param {Binding} binding
 */
function is_referenced_in_template(binding) {
	return binding.references.some(({ node: ref, path }) => {
		if (path[0].type !== 'Fragment') return false;

		for (let i = 1; i < path.length; i++) {
			const node = path[i];
			if (
				node.type === 'FunctionDeclaration' ||
				node.type === 'FunctionExpression' ||
				node.type === 'ArrowFunctionExpression'
			) {
				return false;
			}

			// In runes mode, `bind:this` needs state if the element can change.
			if (node.type === 'BindDirective' && node.name === 'this') {
				return (
					state.runes &&
					path.some(
						({ type }) =>
							type === 'IfBlock' ||
							type === 'EachBlock' ||
							type === 'AwaitBlock' ||
							type === 'KeyBlock'
					)
				);
			}

			// Only warn about legacy state for reactive reads, not one-time reads or writes.
			if (
				!state.runes &&
				(node.type === 'DeclarationTag' ||
					node.type === 'OnDirective' ||
					(node.type === 'Attribute' &&
						is_event_attribute(node) &&
						!is_component_node(path[i - 1])) ||
					(node.type === 'AssignmentExpression' && node.operator === '=' && node.left === ref))
			) {
				return false;
			}
		}

		return true;
	});
}

/**
 * Analyzes the instance's top level statements to calculate which bindings need to wait on which
 * top level statements. This includes indirect blockers such as functions referencing async top level statements.
 *
 * @param {Js} instance
 * @param {ComponentAnalysis} analysis
 * @returns {void}
 */
function calculate_blockers(instance, analysis) {
	/** @param {Binding} binding */
	function is_primitive_const(binding) {
		return (
			binding.declaration_kind === 'const' &&
			binding.initial !== null &&
			is_primitive(binding.initial)
		);
	}

	/**
	 * @param {ESTree.Node} expression
	 * @param {Scope} scope
	 * @param {Set<Binding>} touched
	 * @param {Set<ESTree.Node>} seen
	 */
	const touch = (expression, scope, touched, seen) => {
		if (seen.has(expression)) return;
		seen.add(expression);

		walk(
			expression,
			{ scope },
			{
				_(node, context) {
					const scope = instance.scopes.get(node);
					if (scope) {
						context.next({ scope });
					} else {
						context.next();
					}
				},
				ImportDeclaration(node) {},
				Identifier(node, context) {
					const parent = /** @type {ESTree.Node} */ (context.path.at(-1));
					if (is_reference(node, parent)) {
						const binding = context.state.scope.get(node.name);
						if (binding) {
							touched.add(binding);

							// A top-level primitive constant doesn't alias anything in its initializer.
							// Function-local initializers still run when the function is called.
							if (
								binding.scope.function_depth <= instance.scope.function_depth &&
								is_primitive_const(binding)
							) {
								return;
							}

							for (const { value, scope } of binding.touches) {
								touch(value, scope, touched, seen);
							}
						}
					}
				}
			}
		);
	};

	/**
	 * @param {ESTree.Node} node
	 * @param {Set<Binding>} reads
	 * @param {Set<Binding>} writes
	 * @param {Scope} scope
	 */
	const trace_references = (node, reads, writes, scope) => {
		/**
		 * @param {ESTree.Pattern} node
		 * @param {Scope} scope
		 */
		function update(node, scope) {
			for (const pattern of unwrap_pattern(node)) {
				const node = object(pattern);
				const binding = node && scope.get(node.name);
				if (binding) writes.add(binding);
			}
		}

		// Share seen nodes across calls so transitive assignments are only visited once.
		// Keep separate read/write state because the target sets can differ.
		/** @type {Set<ESTree.Node>} */
		const writes_seen = new Set();
		/** @type {Set<ESTree.Node>} */
		const reads_seen = new Set();

		walk(
			node,
			{ scope },
			{
				_(node, context) {
					const scope = instance.scopes.get(node);
					if (scope) {
						context.next({ scope });
					} else {
						context.next();
					}
				},
				AssignmentExpression(node, context) {
					update(node.left, context.state.scope);
				},
				ForInStatement(node, context) {
					if (node.left.type !== 'VariableDeclaration') update(node.left, context.state.scope);
					context.next();
				},
				ForOfStatement(node, context) {
					if (node.left.type !== 'VariableDeclaration') {
						update(node.left, context.state.scope);
					} else if (
						node.await &&
						node.left.kind === 'var' &&
						context.state.scope.function_depth === 1
					) {
						// `var` escapes the async thunk, unlike `let` and `const`.
						const pattern = node.left.declarations[0].id;
						analysis.instance_body.declarations.push(...extract_identifiers(pattern));
						update(pattern, context.state.scope);
					}
					context.next();
				},
				UpdateExpression(node, context) {
					update(
						/** @type {ESTree.Identifier | ESTree.MemberExpression} */ (node.argument),
						context.state.scope
					);
				},
				CallExpression(node, context) {
					// for now, assume everything touched by the callee ends up mutating the object
					// TODO optimise this better

					// special case — no need to peek inside effects as they only run once async work has completed
					const rune = get_rune(node, context.state.scope);
					if (rune === '$effect') return;

					touch(node, context.state.scope, writes, writes_seen);
				},
				Identifier(node, context) {
					const parent = /** @type {ESTree.Node} */ (context.path.at(-1));
					if (is_reference(node, parent)) {
						const binding = context.state.scope.get(node.name);
						if (binding) {
							reads.add(binding);
						}
					}
				},
				ReturnStatement(node, context) {
					// We have to assume that anything returned from a function, even if it's a function itself,
					// might be called immediately, so we have to touch all references within it. Example:
					// function foo() { return () => blocker; } foo(); // blocker is touched
					if (node.argument) {
						touch(node.argument, context.state.scope, reads, reads_seen);
					}
				},
				// don't look inside functions until they are called
				ArrowFunctionExpression(_, context) {},
				FunctionDeclaration(_, context) {},
				FunctionExpression(_, context) {}
			}
		);
	};

	let awaited = false;

	/** @type {Array<ESTree.Statement | ESTree.VariableDeclarator>} */
	let sync_group = [];

	// TODO this should probably be attached to the scope?
	const promises = b.id('$$promises');

	/**
	 * @param {ESTree.Identifier} id
	 * @param {NonNullable<Binding['blocker']>} blocker
	 */
	function push_declaration(id, blocker) {
		analysis.instance_body.declarations.push(id);

		const binding = /** @type {Binding} */ (instance.scope.get(id.name));
		binding.blocker = blocker;
	}

	function flush_sync_group() {
		if (sync_group.length === 0) return;

		analysis.instance_body.async.push({ nodes: sync_group, has_await: false });
		sync_group = [];
	}

	/**
	 * @param {ESTree.Statement | ESTree.VariableDeclarator} node
	 * @param {boolean} has_await
	 */
	function add_async_node(node, has_await) {
		/** @type {Set<Binding>} */
		const writes = new Set();
		trace_references(node, new Set(), writes, instance.scope);

		// Needs to happen before blocker computation
		if (has_await) flush_sync_group();

		const blocker = /** @type {NonNullable<Binding['blocker']>} */ (
			b.member(promises, b.literal(analysis.instance_body.async.length), true)
		);

		for (const binding of writes) {
			// Passing a primitive constant to a call cannot mutate it. Keep any
			// blocker from its own declaration, but don't wait for the call.
			if (!is_primitive_const(binding)) binding.blocker = blocker;
		}

		if (node.type === 'VariableDeclarator') {
			for (const id of extract_identifiers(node.id)) {
				push_declaration(id, blocker);
			}
		} else if (node.type === 'ClassDeclaration') {
			push_declaration(node.id, blocker);
		}

		if (has_await) {
			analysis.instance_body.async.push({ nodes: [node], has_await: true });
		} else {
			sync_group.push(node);
		}
	}

	/**
	 * Functions and synchronous deriveds can read bindings declared later. Trace them
	 * once we know which statements block those bindings.
	 * @type {Array<ESTree.FunctionDeclaration | ESTree.VariableDeclarator>}
	 */
	const deferred = [];

	for (let node of instance.ast.body) {
		if (node.type === 'ImportDeclaration') {
			analysis.instance_body.hoisted.push(node);
			continue;
		}

		if (node.type === 'ExportDefaultDeclaration' || node.type === 'ExportAllDeclaration') {
			// these can't exist inside `<script>` but TypeScript doesn't know that
			continue;
		}

		if (node.type === 'ExportNamedDeclaration') {
			if (node.declaration) {
				node = node.declaration;
			} else {
				continue;
			}
		}

		if (node.type === 'FunctionDeclaration') {
			analysis.instance_body.sync.push(node);
			deferred.push(node);
		} else if (node.type === 'VariableDeclaration') {
			for (const declarator of node.declarations) {
				const rune = get_rune(declarator.init, instance.scope);
				if (rune === '$props.id') continue;

				const has_await = has_await_expression(declarator);
				awaited ||= has_await;

				const is_function =
					declarator.init?.type === 'ArrowFunctionExpression' ||
					declarator.init?.type === 'FunctionExpression';

				if (is_function || (!has_await && is_derived_rune(rune))) {
					deferred.push(declarator);
				}

				if (is_function || !awaited) {
					// Keep the original declaration when possible for more accurate source maps
					analysis.instance_body.sync.push(
						node.declarations.length === 1 ? node : b.declaration(node.kind, [declarator])
					);
				} else {
					add_async_node(declarator, has_await);
				}
			}
		} else {
			const has_await = has_await_expression(node);
			awaited ||= has_await;

			if (awaited) {
				add_async_node(node, has_await);
			} else {
				analysis.instance_body.sync.push(node);
			}
		}
	}

	// With no top-level await, no binding can have a blocker.
	if (!awaited) return;

	flush_sync_group();

	/**
	 * @param {Binding['blocker']} a
	 * @param {Binding['blocker']} b
	 */
	function latest(a, b) {
		if (!a || !b) return a ?? b;

		const left = /** @type {ESTree.SimpleLiteral & { value: number }} */ (a.property);
		const right = /** @type {ESTree.SimpleLiteral & { value: number }} */ (b.property);
		return left.value >= right.value ? a : b;
	}

	/** @typedef {Pick<Binding, 'blocker'>} Dependency */

	/** @type {Map<Dependency, Dependency[]>} */
	const dependents = new Map();

	/** @type {Set<Dependency>} */
	const pending = new Set();

	// Only deferred outputs and store subscriptions can acquire newer blockers
	// during propagation. All other bindings' blockers are final after the scan.
	/** @type {Set<Dependency>} */
	const changing = new Set();
	for (const node of deferred) {
		for (const id of extract_identifiers(node.id)) {
			changing.add(/** @type {Binding} */ (instance.scope.get(id.name)));
		}
	}
	for (const binding of instance.scope.declarations.values()) {
		if (binding.kind === 'store_sub') changing.add(binding);
	}

	/**
	 * @param {Dependency} binding
	 * @param {Dependency} dependency
	 */
	function add_dependency(binding, dependency) {
		if (binding === dependency) return;

		if (!changing.has(dependency)) {
			const blocker = latest(binding.blocker, dependency.blocker);
			if (blocker !== binding.blocker) {
				binding.blocker = blocker;
				pending.add(binding);
			}
			return;
		}

		const list = dependents.get(dependency) ?? [];
		list.push(binding);
		dependents.set(dependency, list);
		if (dependency.blocker) pending.add(dependency);
	}

	for (const [name, binding] of instance.scope.declarations) {
		if (binding.kind !== 'store_sub') continue;

		const store = instance.scope.get(name.slice(1));
		if (store) add_dependency(binding, store);
	}

	for (const node of deferred) {
		/** @type {Set<Binding>} */
		const reads_writes = new Set();
		const init = node.type === 'VariableDeclarator' ? node.init : node;

		if (
			init?.type === 'FunctionDeclaration' ||
			init?.type === 'ArrowFunctionExpression' ||
			init?.type === 'FunctionExpression'
		) {
			const fn_scope = /** @type {Scope} */ (instance.scopes.get(init));

			if (init.body.type === 'BlockStatement') {
				trace_references(init.body, reads_writes, reads_writes, fn_scope);
			} else {
				// A concise arrow body is an implicit return, so treat it like the
				// `ReturnStatement` visitor in `trace_references` would.
				touch(init.body, fn_scope, reads_writes, new Set());
			}
		} else {
			trace_references(node, reads_writes, reads_writes, instance.scope);
		}

		// Share the dependency set across all outputs of a destructuring declaration.
		/** @type {Dependency} */
		const dependency = { blocker: null };
		changing.add(dependency);
		for (const binding of reads_writes) {
			add_dependency(dependency, binding);
		}
		for (const id of extract_identifiers(node.id)) {
			const binding = /** @type {Binding} */ (instance.scope.get(id.name));
			add_dependency(binding, dependency);
		}
	}

	// A store or a destructuring default can itself depend on a later derived.
	// Propagate only newer blockers, so cycles terminate regardless of declaration order.
	for (const dependency of pending) {
		pending.delete(dependency);
		for (const binding of dependents.get(dependency) ?? []) {
			const blocker = latest(binding.blocker, dependency.blocker);
			if (blocker !== binding.blocker) {
				binding.blocker = blocker;
				pending.add(binding);
			}
		}
	}
}

/**
 * @param {Map<import('estree').LabeledStatement, ReactiveStatement>} unsorted_reactive_declarations
 */
function order_reactive_statements(unsorted_reactive_declarations) {
	/** @typedef {[import('estree').LabeledStatement, ReactiveStatement]} Tuple */

	/** @type {Map<string, Array<Tuple>>} */
	const lookup = new Map();

	for (const [node, declaration] of unsorted_reactive_declarations) {
		for (const binding of declaration.assignments) {
			const statements = lookup.get(binding.node.name) ?? [];
			statements.push([node, declaration]);
			lookup.set(binding.node.name, statements);
		}
	}

	/** @type {Array<[string, string]>} */
	const edges = [];

	for (const [, { assignments, dependencies }] of unsorted_reactive_declarations) {
		for (const assignment of assignments) {
			for (const dependency of dependencies) {
				if (!assignments.has(dependency)) {
					edges.push([assignment.node.name, dependency.node.name]);
				}
			}
		}
	}

	const cycle = check_graph_for_cycles(edges);
	if (cycle?.length) {
		const declaration = /** @type {Tuple[]} */ (lookup.get(cycle[0]))[0];
		e.reactive_declaration_cycle(declaration[0], { cycle: cycle.join(' → ') });
	}

	// We use a map and take advantage of the fact that the spec says insertion order is preserved when iterating
	/** @type {Map<import('estree').LabeledStatement, ReactiveStatement>} */
	const reactive_declarations = new Map();

	/**
	 *
	 * @param {import('estree').LabeledStatement} node
	 * @param {ReactiveStatement} declaration
	 * @returns
	 */
	const add_declaration = (node, declaration) => {
		// Visited set: each ReactiveStatement is stored under exactly one LabeledStatement node
		if (reactive_declarations.has(node)) return;

		for (const binding of declaration.dependencies) {
			if (declaration.assignments.has(binding)) continue;
			for (const [node, earlier] of lookup.get(binding.node.name) ?? []) {
				add_declaration(node, earlier);
			}
		}

		reactive_declarations.set(node, declaration);
	};

	for (const [node, declaration] of unsorted_reactive_declarations) {
		add_declaration(node, declaration);
	}

	return reactive_declarations;
}
