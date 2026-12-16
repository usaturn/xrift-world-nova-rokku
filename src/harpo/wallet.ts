export function coins(total: number) {
  return {
    copper: total % 10,
    silver: Math.floor(total / 10) % 5,
    gold: Math.floor(total / 50) % 2,
    platinum: Math.floor(total / 100),
  }
}
