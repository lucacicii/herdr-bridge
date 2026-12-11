import type { HcTerminal } from '../hc/types';
import { detectAgentProgram } from './sessionMonitor';
import { getEffectiveAgentState } from './sessionState';

/**
 * A terminal is an idle session worth clearing when it is a live agent terminal that is
 * not waiting on the user. Plain shells and finished terminals are excluded on purpose:
 * `getEffectiveAgentState` reports `idle` for both. `keep` is not an exclusion: it only
 * makes herdr-core recover the terminal after a daemon restart, and every terminal this
 * extension creates is kept.
 */
export function isClearableIdleTerminal(term: HcTerminal): boolean {
  if (term.state !== 'live') {
    return false;
  }
  if (!detectAgentProgram(term).isAgent) {
    return false;
  }
  return getEffectiveAgentState(term) === 'idle';
}

export function collectClearableIdle(terms: readonly HcTerminal[]): HcTerminal[] {
  return terms.filter(isClearableIdleTerminal);
}
