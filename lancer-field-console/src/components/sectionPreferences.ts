export type SectionScope = readonly [sourceId: string, actorId: string, view: string];
type PreferenceStorage = Pick<Storage, 'getItem' | 'setItem'>;

// UI preferences never enter the shared character document or its backups.
export class SectionPreferences {
  private memory = new Map<string, boolean>();
  constructor(private storage: () => PreferenceStorage = () => localStorage) {}

  private key(scope: SectionScope, section: string) {
    return `lancer-beacon.sections.v1:${JSON.stringify([...scope, section])}`;
  }

  collapsed(scope: SectionScope, section: string): boolean {
    const key = this.key(scope, section);
    if (this.memory.has(key)) return this.memory.get(key)!;
    let collapsed = false;
    try { collapsed = this.storage().getItem(key) === 'true'; } catch { /* Browser storage may be unavailable. */ }
    this.memory.set(key, collapsed);
    return collapsed;
  }

  setCollapsed(scope: SectionScope, section: string, collapsed: boolean) {
    const key = this.key(scope, section);
    this.memory.set(key, collapsed);
    try { this.storage().setItem(key, String(collapsed)); } catch { /* Keep the in-memory choice. */ }
  }
}

export const sectionPreferences = new SectionPreferences();
