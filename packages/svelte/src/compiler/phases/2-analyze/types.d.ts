import type { Scope } from '../scope.js';
import type { ComponentAnalysis, ReactiveStatement, StateFields } from '../types.js';
import type { AST, ValidatedCompileOptions } from '#compiler';
import type { ExpressionMetadata } from '../nodes.js';
import type { Identifier } from 'estree';

export interface AnalysisState {
	scope: Scope;
	scopes: Map<AST.SvelteNode, Scope>;
	analysis: ComponentAnalysis;
	options: ValidatedCompileOptions;
	/** The part of the component being analyzed, or `null` for a standalone module. */
	ast_type: 'instance' | 'template' | 'module' | null;
	fragment: AST.Fragment | null;
	/**
	 * Tag name of the parent element. `null` if the parent is `svelte:element`, `#snippet`, a component or the root.
	 * Parent doesn't necessarily mean direct path predecessor because there could be `#each`, `#if` etc in-between.
	 */
	parent_element: string | null;
	/** The outermost boundary whose children are never rendered on the server. */
	client_only?: AST.SvelteBoundary;
	/** True if inside DeclarationTag */
	in_declaration_tag: boolean;
	/**
	 * The `function_depth` of the current DeclarationTag's declaration, or `-1` if not inside one.
	 * Reads at exactly this depth are evaluated once when the fragment is created
	 */
	declaration_tag_function_depth: number;
	has_props_rune: boolean;
	/** Which slots the current parent component has */
	component_slots: Set<string>;
	/** Information about the current expression/directive/block value */
	expression: ExpressionMetadata | null;

	/** Used to analyze class state */
	state_fields: StateFields | null;
	/** Private names reserved across a class and its nested classes, with cached numeric suffixes. */
	private_names?: Map<string, number>;

	function_depth: number;

	// legacy stuff
	reactive_statement: null | ReactiveStatement;

	/** Collected info about async `{@const }`/`{let/const ...}` declarations */
	async_consts?: {
		id: Identifier;
		/** How many `$.run(...)` entries are already allocated in this scope */
		declaration_count: number;
	};
}

export type Context<State extends AnalysisState = AnalysisState> = import('zimmerframe').Context<
	AST.SvelteNode,
	State
>;

export type Visitors<State extends AnalysisState = AnalysisState> = import('zimmerframe').Visitors<
	AST.SvelteNode,
	State
>;
