import type { LengthUnit } from "../types";

export function toMm(value: number, unit: LengthUnit): number {
  return unit === "mm" ? value : unit === "cm" ? value * 10 : value * 25.4;
}
