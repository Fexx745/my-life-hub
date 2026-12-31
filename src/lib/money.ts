import Decimal from "decimal.js";

export type MoneyInput = string | number | Decimal;

export function toDecimal(value: MoneyInput): Decimal {
  if (value instanceof Decimal) return value;
  return new Decimal(value);
}

export function addMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).plus(toDecimal(b));
}

export function subMoney(a: MoneyInput, b: MoneyInput): Decimal {
  return toDecimal(a).minus(toDecimal(b));
}

export function sumMoney(values: MoneyInput[]): Decimal {
  return values.reduce<Decimal>(
    (acc, val) => acc.plus(toDecimal(val)),
    new Decimal(0)
  );
}

export function toMoneyString(value: MoneyInput): string {
  return toDecimal(value).toFixed(2);
}

export function formatTHB(
  value: MoneyInput,
  options?: { showSign?: boolean; decimals?: number }
): string {
  const dec = toDecimal(value);
  const decimals = options?.decimals ?? 2;
  const isNeg = dec.isNegative();
  const absNum = dec.abs().toDecimalPlaces(decimals).toNumber();

  const formatted = new Intl.NumberFormat("th-TH", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(absNum);

  if (isNeg) {
    return `-฿${formatted}`;
  }
  if (options?.showSign && dec.greaterThan(0)) {
    return `+฿${formatted}`;
  }
  return `฿${formatted}`;
}

export function calcPercent(part: MoneyInput, total: MoneyInput): number {
  const totalDec = toDecimal(total);
  if (totalDec.isZero()) return 0;
  return toDecimal(part).div(totalDec).times(100).toDecimalPlaces(1).toNumber();
}

export function calcChangePercent(
  current: MoneyInput,
  previous: MoneyInput
): number | null {
  const prevDec = toDecimal(previous);
  if (prevDec.isZero()) return null;
  return toDecimal(current)
    .minus(prevDec)
    .div(prevDec.abs())
    .times(100)
    .toDecimalPlaces(1)
    .toNumber();
}
