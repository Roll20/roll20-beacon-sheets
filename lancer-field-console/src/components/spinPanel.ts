import type { ComputedRef, InjectionKey } from 'vue';

// The card and the imported feature menu share a single guided action and
// history in CombatConsole. Only the initiating card shows inline controls.
export interface SpinPanel {
  key: string;
  pending: boolean;
  name: string;
  warnings: string[];
  canUndo: boolean;
  back: () => void;
  confirm: () => void;
}
export const spinPanelKey: InjectionKey<ComputedRef<SpinPanel | undefined>> = Symbol('spin-panel');
