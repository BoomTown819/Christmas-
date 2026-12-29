export function wantLabel(rating: number): string {
  if (rating >= 5) return 'Dreaming of it';
  if (rating >= 4.5) return 'Must have';
  if (rating >= 3.5) return 'Really want';
  if (rating >= 2.5) return 'Would love it';
  if (rating >= 1.5) return 'Nice to have';
  return 'If there’s room';
}
