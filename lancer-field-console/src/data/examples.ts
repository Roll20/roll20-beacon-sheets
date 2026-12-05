import type { Json } from '../domain/types';

// Synthetic characters shaped like native v3 exports. No player data or copied artwork.
const frame = {
  id: 'mf_everest', name: 'EVEREST', source: 'GMS', mechtype: ['Balanced'],
  stats: { size: 1, structure: 4, stress: 4, armor: 0, hp: 10, evasion: 8, edef: 8, heatcap: 6, repcap: 5, sensor: 10, tech_attack: 0, save: 10, speed: 4, sp: 6 },
  traits: [{ name: 'Initiative', description: 'Consult your LANCER rules for this frame trait; apply actions manually.' }, { name: 'Replaceable Parts', description: 'Consult your LANCER rules for this frame trait; track repair expenditure manually.' }],
  core_system: { name: 'Hyperspec Fuel Injector', active_name: 'Power Up', active_effect: 'Use the core-system rules in your LANCER rulebook. Track core power manually.' },
};
export const pilotExample: Json = {
  EXPORT_TYPE: 'Save Pilot', data: {
    itemType: 'pilot', id: 'example-pilot-kestrel', name: 'Ari Navarro', callsign: 'KESTREL', player_name: 'Example pilot', level: 0,
    background: 'Colonial surveyor', mechSkills: [2, 0, 0, 0], active_index: 0,
    skills: [{ id: 'sk_spot', rank: 1, data: { id: 'sk_spot', name: 'Spot', description: 'Notice details and hidden threats.' } }, { id: 'sk_survive', rank: 1, data: { id: 'sk_survive', name: 'Survive', description: 'Find a way through hostile environments.' } }],
    talents: [{ id: 't_veteran', rank: 1, data: { id: 't_veteran', name: 'Field Veteran [demo]', ranks: [{ name: 'Keep moving', description: 'A demonstration talent card. Replace with your exported character.' }] } }],
    core_bonuses: [], licenses: [],
    loadouts: [{ name: 'Field kit', armor: [], weapons: [{ id: 'pg_sidearm', instanceId: 'example-sidearm', data: { id: 'pg_sidearm', name: 'Light sidearm', type: 'Weapon', damage: [{ type: 'Kinetic', val: '1d3' }], range: [{ type: 'Range', val: 5 }] } }], gear: [] }],
    stats: { stat_version: 1, max: { hp: 6, armor: 0, speed: 4, evasion: 10, edef: 10 }, current: { hp: 6 } },
    mechs: [{ id: 'example-mech-wayfarer', name: 'WAYFARER', frame: frame.id, frameData: frame,
      active_loadout_index: 0, corePower: true,
      stats: { stat_version: 1, max: { hp: 14, heatcap: 6, structure: 4, stress: 4, armor: 0, speed: 4, evasion: 8, edef: 8, repairCapacity: 6, sensorRange: 10, saveTarget: 10, attackBonus: 0, techAttack: 0, sp: 6, hull: 2, agi: 0, sys: 0, eng: 0 }, current: { hp: 14, heat: 0, structure: 4, stress: 4, repairCapacity: 6 } },
      loadouts: [{ id: 'example-loadout', name: 'Survey configuration', mounts: [
        { mount_type: 'Main', slots: [{ weapon: { id: 'mw_assault_rifle', instanceId: 'example-rifle', data: { id: 'mw_assault_rifle', name: 'Assault Rifle', mount: 'Main', type: 'Rifle', damage: [{ type: 'Kinetic', val: '1d6' }], range: [{ type: 'Range', val: 10 }], tags: [{ id: 'tg_reliable', val: 2 }], effect: 'A dependable general-purpose weapon.' } } }] },
        { mount_type: 'Heavy', slots: [{ weapon: { id: 'mw_hmg', instanceId: 'example-hmg', data: { id: 'mw_hmg', name: 'Heavy Machine Gun', mount: 'Heavy', type: 'Cannon', damage: [{ type: 'Kinetic', val: '2d6+4' }], range: [{ type: 'Range', val: 8 }], tags: [{ id: 'tg_inaccurate' }] } } }] },
        { mount_type: 'Flex', slots: [{ weapon: { id: 'mw_blade', instanceId: 'example-blade', data: { id: 'mw_blade', name: 'Tactical Knife', mount: 'Auxiliary', type: 'Melee', damage: [{ type: 'Kinetic', val: '1d3+1' }], range: [{ type: 'Threat', val: 1 }], tags: [] } } }] },
      ], systems: [{ id: 'ms_shield', instanceId: 'example-shield', maxUses: 3, currentUses: 0, data: { id: 'ms_shield', name: 'Survey shield [demo]', effect: 'A demonstration limited-use system. Apply its effects manually.', tags: [{ id: 'tg_limited', val: 3 }] } }], integratedSystems: [], integratedMounts: [] }],
    }],
  },
};

export const npcExample: Json = {
  EXPORT_TYPE: 'Save NPC', data: {
    npcType: 'unit', id: 'example-npc-sentinel', name: 'SENTINEL / 01', tier: 2,
    class: { id: 'npc_demo_sentinel', data: { id: 'npc_demo_sentinel', name: 'Sentinel [demo]', role: 'defender', stats: { hp: [16, 20, 24], armor: 2, evade: [8, 10, 12], edef: [10, 12, 14], heatcap: 8, speed: 3, sensor: 10, save: [10, 12, 14], hull: [2, 3, 4], agility: 0, systems: [1, 2, 3], engineering: [1, 2, 3], size: 1, structure: 1, stress: 1 } } },
    templates: [], features: [
      { id: 'npc_demo_cannon', instanceId: 'npc-cannon', data: { id: 'npc_demo_cannon', name: 'Suppression cannon', type: 'Weapon', weapon_type: 'Heavy Cannon', attack_bonus: [1, 2, 3], accuracy: [0, 0, 1], damage: [{ type: 'Kinetic', val: [5, 7, 9] }], range: [{ type: 'Range', val: 10 }], tags: [{ id: 'tg_loading' }] } },
      { id: 'npc_demo_screen', instanceId: 'npc-screen', data: { id: 'npc_demo_screen', name: 'Defensive screen', type: 'Trait', effect: 'Protect nearby allies. This is illustrative homebrew; adjudicate effects manually.' } },
    ], combat_data: { stats: { stat_version: 1, max: { hp: 20, armor: 2, evasion: 10, edef: 12, heatcap: 8, speed: 3, sensorRange: 10, saveTarget: 12, hull: 3, agi: 0, sys: 2, eng: 2, structure: 1, stress: 1 }, current: { hp: 20, structure: 1, stress: 1, heat: 0 } } },
  },
};
