export const parseAmount = (value: string): number | null | undefined => {
  const cleaned = value.trim().replace(/\s|€/g, '');
  if (cleaned === '') {
    return null;
  }
  const decimal = cleaned.includes(',') ? cleaned.replace(/\./g, '').replace(',', '.') : cleaned;
  if (!/^\d+(\.\d{1,2})?$/.test(decimal)) {
    return undefined;
  }
  return Math.round(Number(decimal) * 100);
};

export const formatAmountInput = (cents: number): string => (cents / 100).toFixed(2);
