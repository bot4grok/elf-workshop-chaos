export function swingX(time: number, amplitude: number, speed: number): number {
  return amplitude * Math.sin(time * speed);
}

export function dropStays(offset: number, maxOffset: number): boolean {
  return Math.abs(offset) <= maxOffset;
}
