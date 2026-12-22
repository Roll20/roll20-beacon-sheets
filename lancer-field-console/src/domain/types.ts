import type { CombatTracker } from './combat';
export type Json = Record<string, any>; // Untrusted upstream records are validated at the import boundary.
export type Kind = 'pilot' | 'mech' | 'npc';
export interface Issue { severity: 'error' | 'warning'; message: string; key?: string; choices?: string[] }
export interface Pack { name: string; version: string; entries: { category: string; data: Json }[] }
export interface EquipmentAction { name: string; activation: string; frequency: string; trigger: string; description: string }
export interface RulesBadge { id: string; label: string; description: string }
export interface Equipment {
  key: string; id: string; name: string; category: string; mount: string; description: string;
  tags: string[]; damage: { type: string; expression: string }[]; range: string;
  attackBonus?: number; accuracy: number; noAttack: boolean; limited?: number; loading: boolean;
  source: string; data: Json;
  actions?: EquipmentAction[];
  tagDetails?: RulesBadge[];
  spinMode?: 'standard' | 'spinning';
  alternateProfile?: Equipment;
}
export interface Resource { current: number; max?: number }
export type Meltdown = { kind: 'preventable'; turns: number } | { kind: 'irreversible' };
export interface ItemState { uses: number; loaded: boolean; destroyed: boolean; frequencyUses?: Record<string, number> }
export interface PortraitCrop { source: string; zoom: number; x: number; y: number; fit?: boolean }
export interface WeaponMount { id: string; label: string; equipmentKeys: string[] }
export interface Actor {
  id: string; kind: Kind; name: string; subtitle: string; portrait: string;
  manufacturer?: string;
  stats: Record<string, number>; statSource: string; equipment: Equipment[];
  initialResources: Record<string, Resource>; initialItems: Record<string, ItemState>;
  initialConditions: string[]; notes: string;
  mounts?: WeaponMount[];
}
export interface SheetDocument {
  blademasterDice?: number;
  unstoppableUsed?: boolean;
  oratorDice?: number;
  voiceOfReasonUsed?: boolean;
  combatActions?: CombatTracker;
  ruleItems?: Record<string, ItemState>;
  schemaVersion: 1; sourceId: string; importedAt: string; name: string; callsign: string;
  level: number; kind: 'pilot' | 'npc'; actors: Actor[];
  details: { name: string; value: string; description?: string }[];
  triggers: { name: string; bonus: number; description: string }[];
  rules: Equipment[]; packs: { name: string; version: string }[]; warnings: string[];
  state: Record<string, { resources: Record<string, Resource>; items: Record<string, ItemState>; conditions: string[]; notes: string; portraitCrop?: PortraitCrop; meltdown?: Meltdown }>;
}
export interface ImportOptions { mechIndex: number; loadoutIndex: number; choices: Record<string, string> }
export interface ImportResult { document?: SheetDocument; issues: Issue[] }
export const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));
export const record = (v: unknown): Json => v && typeof v === 'object' && !Array.isArray(v) ? v as Json : {};
export const array = (v: unknown): any[] => Array.isArray(v) ? v : [];
export const number = (v: unknown, fallback = 0): number => typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : fallback;
export const tierValue = (v: any, tier: number): any => Array.isArray(v) ? v[tier - 1] : v;
export const text = (v: unknown): string => typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';
