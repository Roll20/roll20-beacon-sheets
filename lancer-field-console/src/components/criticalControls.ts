import type { InjectionKey } from 'vue';
import type { Equipment } from '../domain/types';
import type { DamageMode, WeaponAttackHistory } from '../domain/critical';

export interface CriticalControls {
  state: (item: Equipment) => WeaponAttackHistory;
  mode: (item: Equipment, mode: DamageMode) => void;
  select: (item: Equipment, id?: number) => void;
}
export const criticalControlsKey: InjectionKey<CriticalControls> = Symbol('critical-damage-controls');
