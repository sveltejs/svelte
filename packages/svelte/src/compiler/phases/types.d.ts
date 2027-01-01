import type { AST, Binding, StateField } from '#compiler';
import type {
	AssignmentExpression,
	CallExpression,
	ClassBody,
	ClassDeclaration,
	ForInStatement,
	ForOfStatement,
	FunctionDeclaration,
	Identifier,
	LabeledStatement,
	ModuleDeclaration,
	Pattern,
	Program,
	PropertyDefinition,
	Statement,
	UpdateExpression,
	VariableDeclaration,
	VariableDeclarator
} from 'estree';
import type { Scope, ScopeRoot } from './scope.js';
import type { ExpressionMetadata } from './nodes.js';

export interface StateFields {
	public: Map<string | PropertyDefinition, StateField>;
	/** A non-reactive private member shadows an enclosing field of the same name. */
	private: Map<string, StateField | null>;
	parent: StateFields | null;
	has_computed_declaration: boolean;
}

export interface Js {
	ast: Program;
	scope: Scope;
	scopes: Map<AST.SvelteNode, Scope>;
	has_await: boolean;
}

export interface Template {
	ast: AST.Fragment;
	scope: Scope;
	scopes: Map<AST.SvelteNode, Scope>;
}

export interface ReactiveStatement {
	assignments: Set<Binding>;
	dependencies: Binding[];
}

export interface AwaitedDeclaration {
	id: Identifier;
	has_await: boolean;
	pattern: Pattern;
	metadata: ExpressionMetadata;
	updated_by: Set<Identifier>;
}

/**
 * Analysis common to modules and components
 */
export interface Analysis {
	module: Js;
	/** @deprecated use `component_name` from `state.js` instead */
	name: string; // TODO should this be filename? it's used in `compileModule` as well as `compile`
	/** @deprecated use `runes` from `state.js` instead */
	runes: boolean;
	immutable: boolean;
	/** True if `$inspect.trace` is used */
	tracing: boolean;
	comments: AST.JSComment[];

	classes: Map<ClassBody, StateFields>;
	/** Loop targets are checked after analysis, when all binding kinds are known. */
	loop_assignments: [Identifier, Binding][];

	// TODO figure out if we can move this to ComponentAnalysis
	accessors: boolean;

	/** A set of deriveds that contain `await` expressions */
	async_deriveds: Set<CallExpression>;
}

export interface ComponentAnalysis extends Analysis {
	root: ScopeRoot;
	instance: Js;
	template: Template;
	/** Used for CSS pruning and scoping */
	elements: Array<AST.RegularElement | AST.SvelteElement>;
	native_slots: AST.SlotElement[];
	runes: boolean;
	maybe_runes: boolean;
	tracing: boolean;
	exports: Array<{ name: string; alias: string | null }>;
	/** Whether the component uses `$$props` */
	uses_props: boolean;
	/** The component ID variable name, if any */
	props_id: Identifier | null;
	/** Whether the component uses `$$restProps` */
	uses_rest_props: boolean;
	/** Whether the component uses `$$slots` */
	uses_slots: boolean;
	uses_component_bindings: boolean;
	uses_render_tags: boolean;
	needs_context: boolean;
	needs_mutation_validation: boolean;
	needs_props: boolean;
	/** Set to the first event directive (on:x) found on a DOM element in the code */
	event_directive_node: AST.OnDirective | null;
	/** true if uses event attributes (onclick) on a DOM element */
	uses_event_attributes: boolean;
	/**
	 * Contains the content of `<svelte:options customElement={...} />`,
	 * or if not present a boolean which corresponds to the compiler option value
	 */
	custom_element: boolean | AST.SvelteOptions['customElement'];
	/** If `true`, should append styles through JavaScript */
	inject_styles: boolean;
	legacy_each_assignment?:
		| AssignmentExpression
		| UpdateExpression
		| ForInStatement
		| ForOfStatement
		| AST.BindDirective;
	reactive_statements: Map<LabeledStatement, ReactiveStatement>;
	/** Identifiers that make up the `bind:group` expression -> internal group binding name */
	binding_groups: Map<[key: string, bindings: Array<Binding | null>], Identifier>;
	slot_names: Map<string, AST.SlotElement>;
	css: {
		ast: AST.CSS.StyleSheet | null;
		hash: string;
		keyframes: string[];
		has_global: boolean;
	};
	/** @deprecated use `source` from `state.js` instead */
	source: string;
	/**
	 * Every render tag/component, and whether it could be definitively resolved or not
	 */
	snippet_renderers: Map<
		AST.RenderTag | AST.Component | AST.SvelteComponent | AST.SvelteSelf,
		boolean
	>;
	/**
	 * Every snippet that is declared locally
	 */
	snippets: Set<AST.SnippetBlock>;
	/**
	 * Pre-transformed `<script>` block
	 */
	instance_body: {
		hoisted: Array<Statement | ModuleDeclaration>;
		sync: Array<Statement | ModuleDeclaration | VariableDeclaration>;
		async: Array<{ nodes: Array<Statement | VariableDeclarator>; has_await: boolean }>;
		declarations: Array<Identifier>;
	};
}
