import { describe, expect, it } from 'vitest';
import { geoArea, geoMercator } from 'd3-geo';
import type { Geometry } from 'geojson';
import maps from '../content/atlas-dispatch/maps.json';
import {
  advanceDispatch, answerDispatch, createDispatch, dispatchOrder,
  dispatchPacks, dispatchScore,
} from '../packages/atlas-dispatch/model';

describe('authored atlas dispatches', () => {
  it('covers the four featured countries with distinct, sourced clues and meaningful explanations', () => {
    expect(Object.keys(dispatchPacks).sort()).toEqual(['JPN', 'KEN', 'KOR', 'MEX']);
    for (const pack of Object.values(dispatchPacks)) {
      expect(pack.clues).toHaveLength(3);
      expect(new Set(pack.clues.map(clue => clue.targetId)).size).toBe(3);
      for (const clue of pack.clues) {
        expect(pack.sites.some(site => site.id === clue.targetId)).toBe(true);
        expect(clue.explanation.length).toBeGreaterThan(110);
        expect(clue.direction.length).toBeGreaterThan(30);
      }
      for (const site of pack.sites) {
        expect(site.sourceId).toMatch(/^\d+$/);
        expect(site.coordinateNote.length).toBeGreaterThan(20);
        expect(site.coordinates[0]).toBeGreaterThanOrEqual(-180);
        expect(site.coordinates[0]).toBeLessThanOrEqual(180);
        expect(site.coordinates[1]).toBeGreaterThanOrEqual(-90);
        expect(site.coordinates[1]).toBeLessThanOrEqual(90);
      }
    }
  });
  it('uses small correctly wound real country geometries with finite regional marker positions', () => {
    for (const [id, map] of Object.entries(maps.maps)) {
      const geometry = map.geometry as Geometry;
      expect(geoArea(geometry)).toBeGreaterThan(0);
      expect(geoArea(geometry)).toBeLessThan(.1);
      const projection = geoMercator().fitExtent([[52, 40], [348, 212]], { type: 'MultiPoint', coordinates: dispatchPacks[id].sites.map(site => site.coordinates) });
      for (const site of dispatchPacks[id].sites) {
        const [x, y] = projection(site.coordinates)!;
        expect(x).toBeGreaterThanOrEqual(51.9); expect(x).toBeLessThanOrEqual(348.1);
        expect(y).toBeGreaterThanOrEqual(39.9); expect(y).toBeLessThanOrEqual(212.1);
      }
    }
  });
  it('grades once, schedules a later revisit, and distinguishes first try from corrected recall', () => {
    const pack = dispatchPacks.JPN;
    let run = createDispatch(pack, 71);
    const missed = pack.clues.find(clue => clue.id === run.queue[0].clueId)!;
    const wrong = pack.sites.find(site => site.id !== missed.targetId)!;
    run = answerDispatch(pack, run, wrong.id);
    expect(run.queue).toHaveLength(4);
    expect(run.queue[3]).toEqual({ clueId: missed.id, retry: true });
    expect(answerDispatch(pack, run, missed.targetId)).toBe(run);
    while (!run.complete) {
      if (!run.selection) {
        const clue = pack.clues.find(item => item.id === run.queue[run.index].clueId)!;
        run = answerDispatch(pack, run, clue.targetId);
      }
      run = advanceDispatch(run);
    }
    expect(run.answers).toHaveLength(4);
    expect(dispatchScore(run)).toBe(2);
    expect(run.answers[3]).toMatchObject({ correct: true, retry: true });
    expect(advanceDispatch(run)).toBe(run);
  });
  it('never loops a failed revisit forever or accepts an unknown destination', () => {
    const pack = dispatchPacks.KEN;
    let run = createDispatch(pack, 0);
    expect(answerDispatch(pack, run, 'invented-place')).toBe(run);
    expect(advanceDispatch(run)).toBe(run);
    while (!run.complete) {
      const clue = pack.clues.find(item => item.id === run.queue[run.index].clueId)!;
      run = advanceDispatch(answerDispatch(pack, run, pack.sites.find(site => site.id !== clue.targetId)!.id));
    }
    expect(run.queue).toHaveLength(6);
    expect(dispatchScore(run)).toBe(0);
  });
  it('changes replay order reproducibly without changing place coordinates', () => {
    const sites = dispatchPacks.MEX.sites;
    const before = JSON.stringify(sites);
    expect(dispatchOrder(sites, 78)).toEqual(dispatchOrder(sites, 78));
    expect(new Set(Array.from({ length: 12 }, (_, seed) => dispatchOrder(sites, seed * 104729).map(site => site.id).join())).size).toBeGreaterThan(2);
    expect(JSON.stringify(sites)).toBe(before);
  });
});
