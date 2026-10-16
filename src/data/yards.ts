export type ListingTier = 'free' | 'participating' | 'preferred';
export type Yard = {id:string;name:string;city:string;state:string;country:string;website?:string;phone?:string;tier:ListingTier;verified?:boolean;sourceUrl?:string};
export const yards: Yard[] = []; // Populated only with verified source data; no fabricated listings.
export const effectiveTier = (yard: Pick<Yard,'tier'>): ListingTier => yard.tier;
