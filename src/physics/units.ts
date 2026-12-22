export const G = 9.80665

export const kgfToN = (value: number): number => value * G
export const nmmToNm = (value: number): number => value * 1000
export const nmToNmm = (value: number): number => value / 1000
export const mmToM = (value: number): number => value / 1000
export const mToMm = (value: number): number => value * 1000
export const kmhToMs = (value: number): number => value / 3.6
export const msToKmh = (value: number): number => value * 3.6
