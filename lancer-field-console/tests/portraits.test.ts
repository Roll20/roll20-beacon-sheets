import { describe, it, expect } from 'vitest';
import { normalizePortraitCrop, resolvePortrait } from '../src/domain/portraits';
import { decodeDocument } from '../src/adapters/storage';
import { readCharacter, importCharacter, reimport } from '../src/domain/importer';
import { pilotExample, npcExample } from '../src/data/examples';

describe('COMP/CON portraits', () => {
  it('bounds crop settings and centers older saves or a changed portrait', () => {
    const source = 'https://example.com/pilot.png';
    expect(normalizePortraitCrop(undefined, source)).toEqual({ source, zoom: 1, x: 50, y: 50 });
    expect(normalizePortraitCrop({ source, zoom: 99, x: -20, y: NaN }, source)).toEqual({ source, zoom: 4, x: 0, y: 50 });
    expect(normalizePortraitCrop({ source, zoom: 0.5, x: 50, y: 50, fit: true }, source)).toEqual({ source, zoom: 0.5, x: 50, y: 50, fit: true });
    expect(normalizePortraitCrop({ source, zoom: -1 }, source).zoom).toBe(0.01);
    expect(normalizePortraitCrop({ source: 'old', zoom: 3, x: 0, y: 100 }, source)).toEqual({ source, zoom: 1, x: 50, y: 50 });
  });
  it('persists separate pilot/mech crops through backups and ordinary reimports, and drops crops for new images', () => {
    const raw = readCharacter(JSON.stringify(pilotExample));
    raw.img = { cloud_portrait: 'https://example.com/pilot.png' };
    raw.mechs[0].img = { cloud_portrait: 'https://example.com/mech.png' };
    const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
    const previous = importCharacter(raw, [], options).document!;
    previous.actors.forEach((actor, index) => { previous.state[actor.id].portraitCrop = { source: actor.portrait, zoom: index + 2, x: 20, y: 80 }; });
    const restored = decodeDocument(JSON.stringify(previous))!;
    expect(restored.state).toEqual(previous.state);
    const next = importCharacter(raw, [], options).document!;
    const merged = reimport(next, restored);
    for (const actor of merged.actors) expect(merged.state[actor.id].portraitCrop).toEqual(previous.state[actor.id].portraitCrop);
    next.actors[1].portrait = 'https://example.com/new-mech.png';
    const changed = reimport(next, restored);
    expect(changed.state[next.actors[1].id].portraitCrop).toBeUndefined();
    expect(changed.state[next.actors[0].id].portraitCrop).toEqual(previous.state[next.actors[0].id].portraitCrop);
    expect(reimport(next, restored, true).state[next.actors[0].id].portraitCrop).toBeUndefined();
  });
  it('prefers cloud_portrait over the legacy portrait like COMP/CON does', () => {
    expect(resolvePortrait({ img: { cloud_portrait: 'https://example.com/cloud.png', portrait: 'https://example.com/old.png' } })).toBe('https://example.com/cloud.png');
  });
  it('falls back through legacy URL and avatar image sources', () => {
    expect(resolvePortrait({ img: { portrait: 'https://example.com/legacy.png' } })).toBe('https://example.com/legacy.png');
    expect(resolvePortrait({ img: { url: 'https://example.com/compat.png' } })).toBe('https://example.com/compat.png');
    expect(resolvePortrait({ img: { avatar: { image: { src: 'https://example.com/avatar.png' } } } })).toBe('https://example.com/avatar.png');
  });
  it('preserves embedded raster images', () => {
    const image = 'data:image/png;base64,iVBORw0KGgo=';
    expect(resolvePortrait({ img: { portrait: image } })).toBe(image);
  });
  it('resolves public COMP/CON paths and explicit frame images', () => {
    expect(resolvePortrait({ img: { cloud_portrait: '/img/pilot/nodata.webp' } })).toBe('https://compcon.app/img/pilot/nodata.webp');
    expect(resolvePortrait({}, { image_url: 'https://example.com/frame.webp' })).toBe('https://example.com/frame.webp');
  });
  it('rejects nonportable or executable sources and can use a valid fallback', () => {
    for (const source of ['javascript:alert(1)', 'file:///C:/portrait.png', 'blob:https://compcon.app/temporary', 'data:text/html;base64,AAAA', 'data:image/svg+xml;base64,AAAA', 'https://user:password@example.com/image']) {
      expect(resolvePortrait({ img: { cloud_portrait: source } })).toBe('');
      expect(resolvePortrait({ img: { cloud_portrait: source, portrait: 'https://example.com/fallback.png' } })).toBe('https://example.com/fallback.png');
    }
  });
  it('imports portraits for pilots, mechs and NPCs and restores them on reimport without resetting HP', () => {
    const raw = readCharacter(JSON.stringify(pilotExample));
    raw.img = { cloud_portrait: 'https://example.com/pilot.png' };
    raw.mechs[0].img = { cloud_portrait: 'https://example.com/mech.png' };
    const options = { mechIndex: 0, loadoutIndex: 0, choices: {} };
    const next = importCharacter(raw, [], options).document!;
    expect(next.actors.map(a => a.portrait)).toEqual(['https://example.com/pilot.png', 'https://example.com/mech.png']);
    const previous = importCharacter(readCharacter(JSON.stringify(pilotExample)), [], options).document!;
    previous.state[previous.actors[1].id].resources.hp.current = 3;
    const merged = reimport(next, previous);
    expect(merged.actors[1].portrait).toBe('https://example.com/mech.png');
    expect(merged.state[merged.actors[1].id].resources.hp.current).toBe(3);
    const npc = readCharacter(JSON.stringify(npcExample));
    npc.img = { cloud_portrait: 'https://example.com/npc.png' };
    expect(importCharacter(npc, [], options).document!.actors[0].portrait).toBe('https://example.com/npc.png');
  });
});
