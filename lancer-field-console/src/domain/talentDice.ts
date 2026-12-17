import { array, record, type Json } from './types';

export function validPool(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= 3;
}

export function savedTalentDice(id: 'ctr_duelist' | 'ctr_voice_of_reason', pilot: Json, mech?: Json): number | undefined {
  for (const owner of [pilot, mech]) {
    for (const counter of array(record(owner?.counters).counter_data)) {
      if (counter?.id !== id) continue;
      if (validPool(counter.val)) return counter.val;
      // The Rank III LCP counter allows four, but the talent caps the pool at three.
      if (id === 'ctr_voice_of_reason' && Number.isSafeInteger(counter.val) && counter.val > 3) return 3;
    }
  }
}
