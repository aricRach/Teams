export type RatingTier = 'excellent' | 'good' | 'average' | 'below' | 'poor';

/** Color band of a 0-10 rating badge: 8+ green, 7+ light green, 6+ yellow, 5+ orange, under 5 red. */
export function ratingTier(rating: number): RatingTier {
  if (rating >= 8) return 'excellent';
  if (rating >= 7) return 'good';
  if (rating >= 6) return 'average';
  if (rating >= 5) return 'below';
  return 'poor';
}
