import type { Country } from '../../apps/web/types';
import { dispatchPacks, type DispatchPack } from './model';
import { generateCityDispatch } from './generate';

/** Small synchronous catalogue; map artwork and modal UI remain lazy loaded. */
export function resolveDispatchPack(countryId: string, country?: Country, variant = 0): DispatchPack | null {
  if (Object.hasOwn(dispatchPacks, countryId)) return dispatchPacks[countryId];
  if (!country || country.id !== countryId || !country.geometry) return null;
  return generateCityDispatch(country, variant);
}
export function hasAtlasDispatch(countryId: string, country?: Country) {
  return resolveDispatchPack(countryId, country) !== null;
}
