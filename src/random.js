// Keep the RNG cursor inside the match so a replay repeats every roll.
export function random(state) {
  if(state.seed===undefined) return Math.random()
  state.seed=(Math.imul(state.seed,1664525)+1013904223)>>>0
  return state.seed/4294967296
}
