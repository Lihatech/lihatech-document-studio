import type { Letter } from '../types';

// Keep the established whole-rupee input format, without inventing compensation for blank inputs.
export function parseAnnualCompensation(value: string): number {
  const amount = Number(value.replace(/[^0-9]/g, ''));
  return Number.isFinite(amount) && amount > 0 ? amount : 0;
}

// Employer costs are part of CTC, not monthly gross earnings or employee deductions.
export function getOfferSalaryBreakdown(letter: Partial<Letter>) {
  const annualCTC = parseAnnualCompensation(letter.stipend || '');
  const monthlyCTC = Math.round(annualCTC / 12);
  const amount = (value: number | undefined, fallback = 0) => value === undefined ? fallback : Number(value);
  // Keep older offers without saved components on their original calculation.
  const legacyAutomatic = !letter.customSalaryEnabled && letter.salaryAutoBasic === undefined;
  const employerPF = amount(letter.customEmployerPFMonthly, legacyAutomatic && annualCTC >= 250000 ? 1800 : 0);
  const employerESIC = amount(letter.customEmployerESICMonthly, legacyAutomatic && monthlyCTC <= 21000 ? Math.round(monthlyCTC * 0.0325) : 0);
  const gratuityProvision = amount(letter.customOtherBenefitsMonthly, legacyAutomatic ? Math.round((monthlyCTC - employerPF) * 0.0481) : 0);
  const otherAllowance = amount(letter.customOtherMonthly);
  const monthlyGross = monthlyCTC - employerPF - employerESIC - gratuityProvision;
  // Saved components are snapshots. Automatic fields are recalculated by the editor
  // only when their input is omitted, never by overwriting persisted amounts.
  const basicPay = (letter.salaryAutoBasic && letter.customBasicMonthly === undefined) || !letter.customSalaryEnabled
    ? Math.round(monthlyGross * 0.5)
    : amount(letter.customBasicMonthly, monthlyCTC - otherAllowance - amount(letter.customHraMonthly) - amount(letter.customSpecialMonthly) - employerPF - employerESIC - gratuityProvision);
  const hra = (letter.salaryAutoHra && letter.customHraMonthly === undefined) || !letter.customSalaryEnabled
    ? Math.round(basicPay * 0.4) : amount(letter.customHraMonthly);
  const specialAllowance = (letter.salaryAutoSpecial && letter.customSpecialMonthly === undefined) || !letter.customSalaryEnabled
    ? monthlyGross - basicPay - hra - otherAllowance : amount(letter.customSpecialMonthly);
  const grossFixedEarnings = basicPay + hra + specialAllowance + otherAllowance;
  const calcMonthlyCTC = grossFixedEarnings + employerPF + employerESIC + gratuityProvision;
  const calcAnnualCTC = calcMonthlyCTC * 12;
  const values = [basicPay, hra, specialAllowance, otherAllowance, employerPF, employerESIC, gratuityProvision];
  const valid = values.every(value => Number.isFinite(value) && value >= 0) && Math.abs(calcMonthlyCTC - monthlyCTC) < 0.01;
  return { annualCTC, monthlyCTC, monthlyGross, employerPF, employerESIC, gratuityProvision, basicPay, hra, specialAllowance, otherAllowance, grossFixedEarnings, calcMonthlyCTC, calcAnnualCTC, valid };
}
