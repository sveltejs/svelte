export interface TickContext {
	inv_mass: number;
	dt: number;
	complete: boolean;
	has_dates: boolean;
	opts: {
		stiffness: number;
		damping: number;
		precision: number;
	};
	settled: boolean;
}
