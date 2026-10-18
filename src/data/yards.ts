import imported from './yards.generated.json';
export type ListingTier = 'free' | 'participating' | 'preferred';
export type Yard = {id:string;name:string;city:string;state:string;country:string;website?:string;phone?:string;tier:ListingTier;verified?:boolean;sourceUrl?:string;locationPending?:boolean};
export const yards: Yard[] = imported as Yard[];
export const effectiveTier = (yard: Pick<Yard,'tier'>): ListingTier => yard.tier;

