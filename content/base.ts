/** What every piece of furniture can do, players' and decoys' alike. Where one differs from the others, that stands in `tuning.json`. */
export const BASE = {
  speed: 2.6,
  turn: 16,
  stepUp: 0.25,
  /** Only for show; onto what a hop gets is up to `jumpClimb`, and 0 is nothing. */
  jumpHeight: 0.12,
  jumpSeconds: 0.4,
  jumpClimb: 0,
  hideSeconds: 1.5,
  doorSeconds: 2,
  sight: 6,
  eye: 1.2,
  safeFall: 1.2,
  dizzySeconds: 2,
  hp: 1,
  mass: 40,
};
export type Abilities = typeof BASE;
