import type { Store } from '#shared';
import { STATE_SYMBOL } from './constants.js';
import type { Batch } from './reactivity/batch.js';
import type { Effect, Source, Value } from './reactivity/types.js';

declare global {
	interface Window {
		__svelte?: {
			/** hydratables */
			h?: Map<string, unknown>;
		};
	}
}

/** What a server-rendered input with a spread attribute looked like before it was hydrated */
export type InputState = {
	/** Set if the user changed it */
	checked: boolean | null;
	/** Set once the user has picked files or otherwise changed the input */
	files: boolean;
	/** While the spread attributes are being waited for, what to run once they are applied */
	pending: null | Array<() => void>;
};

type EventCallback = (event: Event) => boolean;
export type EventCallbackMap = Record<string, EventCallback | EventCallback[]>;

// For all the core internal objects, we use single-character property strings.
// This not only reduces code-size and parsing, but it also improves the performance
// when the JS VM JITs the code.

export type ComponentContext = {
	/** parent */
	p: null | ComponentContext;
	/** context */
	c: null | Map<unknown, unknown>;
	/** deferred effects */
	e: null | Array<() => void | (() => void)>;
	/** True if initialized, i.e. pop() ran */
	i: boolean;
	/**
	 * props — needed for legacy mode lifecycle functions, and for `createEventDispatcher`
	 * @deprecated remove in 6.0
	 */
	s: Record<string, unknown>;
	/**
	 * exports (and props, if `accessors: true`) — needed for `createEventDispatcher`
	 * @deprecated remove in 6.0
	 */
	x: Record<string, any> | null;
	/**
	 * The parent effect of this component
	 * TODO 6.0 this is used to control `bind:this` timing that might change,
	 * in which case we can remove this property
	 */
	r: Effect;
	/**
	 * legacy stuff
	 * @deprecated remove in 6.0
	 */
	l: null | {
		/** local signals (needed for beforeUpdate/afterUpdate) */
		s: null | Source[];
		/** update_callbacks */
		u: null | {
			/** afterUpdate callbacks */
			a: Array<() => void>;
			/** beforeUpdate callbacks */
			b: Array<() => void>;
			/** onMount callbacks */
			m: Array<() => any>;
		};
		/** `$:` statements */
		$: any[];
	};
	/**
	 * dev mode only: the component function
	 */
	function?: any;
};

export type ComponentContextLegacy = ComponentContext & {
	l: NonNullable<ComponentContext['l']>;
};

export type Equals = (this: Pick<Value, 'v'>, value: unknown) => boolean;

export type TemplateNode = Text | Element | Comment;

export type Dom = TemplateNode | TemplateNode[];

export type EachOutroGroup = {
	pending: Set<Effect>;
	done: Set<Effect>;
};

export type EachState = {
	/** the each block effect */
	effect: Effect;
	/** flags */
	flags: number;
	/** a key -> item lookup */
	items: Map<any, EachItem>;
	/** a batch -> keys lookup of all keys that are still needed */
	pending: Map<Batch, Set<any>>;
	/** all outro groups that this item is a part of */
	outrogroups: Set<EachOutroGroup> | null;
	/** `{:else}` effect */
	fallback: Effect | null;
};

export type EachItem = {
	/** value */
	v: Source<any> | null;
	/** index */
	i: Source<number> | null;
	/** effect */
	e: Effect;
};

export interface TransitionManager {
	/** Whether the `global` modifier was used (i.e. `transition:fade|global`) */
	is_global: boolean;
	/** Called inside `resume_effect` */
	in: () => void;
	/** Called inside `pause_effect` */
	out: (callback?: () => void) => void;
	/** Called inside `destroy_effect` */
	stop: () => void;
}

export interface AnimationManager {
	/** An element with an `animate:` directive */
	element: Element;
	/** Called during keyed each block reconciliation, before updates */
	measure: () => void;
	/** Called during keyed each block reconciliation, after updates — this triggers the animation */
	apply: () => void;
	/**
	 * Capture the element's pre-absolute-positioning size + original styles.
	 * Pure read pass — runs before any items have been mutated so the captured
	 * dimensions reflect the original layout (matters in flex/grid containers).
	 */
	capture_size: () => void;
	/**
	 * Apply `position: absolute` and the captured size. Pure write pass — runs
	 * after all items' sizes have been captured, so the layout invalidation
	 * is batched into a single subsequent flush.
	 */
	set_position: () => void;
	/**
	 * Read the element's post-absolute bounding rect and apply a compensating
	 * transform so it visually stays at its captured-`from` position. The first
	 * call in a batch pays one layout flush; subsequent calls in the same
	 * batch are flush-free because `transform` is compositor-only.
	 */
	set_transform: () => void;
	/** Unfix the element position if the outro is aborted */
	unfix: () => void;
}

export interface Animation {
	/** Abort the animation */
	abort: () => void;
	/** Allow the animation to continue running, but remove any callback. This prevents the removal of an outroing block if the corresponding intro has a `delay` */
	deactivate: () => void;
	/** Resets an animation to its starting state, if it uses `tick`. Exposed as a separate method so that an aborted `out:` can still reset even if the `outro` had already completed */
	reset: () => void;
	/** Get the `t` value (between `0` and `1`) of the animation, so that its counterpart can start from the right place */
	t: () => number;
}

export type TransitionFn<P> = (
	element: Element,
	props: P,
	options: { direction?: 'in' | 'out' | 'both' }
) => AnimationConfig | ((options: { direction?: 'in' | 'out' }) => AnimationConfig);

export type AnimateFn<P> = (
	element: Element,
	rects: { from: DOMRect; to: DOMRect },
	props: P
) => AnimationConfig;

export type AnimationConfig = {
	delay?: number;
	duration?: number;
	easing?: (t: number) => number;
	css?: (t: number, u: number) => string;
	tick?: (t: number, u: number) => string;
};

export type StoreReferencesContainer = Record<
	string,
	{
		store: Store<any> | null;
		unsubscribe: Function;
		source: Source<any>;
	}
>;

export type ActionPayload<P> = { destroy?: () => void; update?: (value: P) => void };

export type Raf = {
	/** Alias for `requestAnimationFrame`, exposed in such a way that we can override in tests */
	tick: (callback: (time: DOMHighResTimeStamp) => void) => any;
	/** Alias for `performance.now()`, exposed in such a way that we can override in tests */
	now: () => number;
	/** A set of tasks that will run to completion, unless aborted */
	tasks: Set<TaskEntry>;
};

export interface Task {
	abort(): void;
	promise: Promise<void>;
}

export type TaskCallback = (now: number) => boolean | void;

export type TaskEntry = { c: TaskCallback; f: () => void };

export type ProxyStateObject<T = Record<string | symbol, any>> = T & {
	[STATE_SYMBOL]: T;
};

export type SourceLocation =
	| [line: number, column: number]
	| [line: number, column: number, SourceLocation[]];

export interface DevStackEntry {
	file: string;
	type: 'component' | 'if' | 'each' | 'await' | 'key' | 'render';
	line: number;
	column: number;
	parent: DevStackEntry | null;
	componentTag?: string;
	/** The source text of the `{@render}` callee, e.g. `children` or `props.row` */
	snippetName?: string;
}

export * from './reactivity/types';
