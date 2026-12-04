/** Up to two letters for an avatar without a photo: "Aric Rachmany" -> "AR". */
export function nameInitials(name: string): string {
  return name.trim().split(/[\s-]+/).filter(Boolean).slice(0, 2).map(word => word[0]).join('').toUpperCase();
}
