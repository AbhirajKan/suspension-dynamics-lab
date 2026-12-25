/** Small-angle spring + installed bar stiffness (N·m/degree). See PHYSICS_SPEC §8. */
export function rollStiffness(wheelNm: number, trackMm: number, barNmDeg: number) {
  if (!(wheelNm > 0 && trackMm > 0 && barNmDeg >= 0)) throw new RangeError('Invalid axle input')
  return (((wheelNm * (trackMm / 1000) ** 2) / 2) * Math.PI) / 180 + barNmDeg
}

/** Local body-relative approximation, only for measured inputs. */
export function camberAt(staticDeg: number, degPer10mm: number, bumpMm: number) {
  return staticDeg + (degPer10mm * bumpMm) / 10
}
