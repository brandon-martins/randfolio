/** Monthly repayment on a fixed-rate bond, as an unrounded amount in rands. */
export function monthlyRepayment(
  principal: number,
  annualRatePercent: number,
  years: number,
): number {
  const months = years * 12;
  if (principal <= 0) return 0;
  const monthlyRate = annualRatePercent / 100 / 12;
  if (monthlyRate === 0) return principal / months;
  const growth = Math.pow(1 + monthlyRate, months);
  return (principal * monthlyRate * growth) / (growth - 1);
}
