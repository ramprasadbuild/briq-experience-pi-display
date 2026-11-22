// How the TV's film follows the tablet. A seek on a large video can take longer than the gap it
// fixes, so seeking on every small drift never catches up. Small gaps are closed by playing
// slightly faster or slower; only a large gap seeks, aimed ahead to cover the seek's own time.

/** Beyond this gap (seconds) the film jumps instead of easing back. */
export const SEEK_GAP_S = 3;
/** After a seek, give the film this long to settle before seeking again. */
export const SEEK_COOLDOWN_MS = 6000;
/** A seek still unfinished after this long means the hardware decoder has hung. */
export const SEEK_HUNG_MS = 10_000;
const PAUSED_GAP_S = 0.25;
const IN_STEP_S = 0.15;
const MAX_NUDGE = 0.08;
const MAX_LEAD_S = 4;

export const seekHung = (seekingSince, now) => seekingSince != null && now - seekingSince >= SEEK_HUNG_MS;

/**
 * @returns {{seekTo: number|null, rate: number}} where to jump (if anywhere) and the playback rate.
 */
export function filmSync({ current, want, playing, seeking, rate = 1, now, lastSeekAt = 0, seekCostS = 0.5 }) {
  if (seeking || !Number.isFinite(want)) return { seekTo: null, rate };
  const gap = want - current;
  if (!playing) return { seekTo: Math.abs(gap) > PAUSED_GAP_S ? want : null, rate };
  if (Math.abs(gap) >= SEEK_GAP_S) {
    if (now - lastSeekAt < SEEK_COOLDOWN_MS) return { seekTo: null, rate };
    return { seekTo: want + Math.min(Math.max(seekCostS, 0), MAX_LEAD_S) * rate, rate };
  }
  if (Math.abs(gap) < IN_STEP_S) return { seekTo: null, rate };
  const nudge = Math.max(-MAX_NUDGE, Math.min(MAX_NUDGE, gap * 0.15));
  return { seekTo: null, rate: rate * (1 + nudge) };
}
