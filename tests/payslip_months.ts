import assert from 'node:assert/strict';
import { getPayslipMonths, payslipMonthInput, currentPayslipMonth } from '../src/utils/payslipMonths';

const months = getPayslipMonths('2023-12', '2024-03', 31);
assert.deepEqual(months.map(month => month.monthAndYear), ['December 2023', 'January 2024', 'February 2024', 'March 2024']);
assert.deepEqual(months.map(month => month.paymentDate), ['2023-12-31', '2024-01-31', '2024-02-29', '2024-03-31']);
assert.equal(months[2].daysInMonth, 29);
assert.deepEqual(getPayslipMonths('2024-03', '2024-02', 15), []);
assert.deepEqual(getPayslipMonths('2024-01', '2029-01', 15), []);
console.log('Payslip month range checks passed.');
for (const month of months) {
  const input = payslipMonthInput(month.monthAndYear);
  assert.equal(getPayslipMonths(input, input, 1)[0].monthAndYear, month.monthAndYear);
}
assert.equal(payslipMonthInput('June 2026'), '2026-06');
assert.equal(payslipMonthInput('2026-12'), '2026-12');
assert.equal(payslipMonthInput(''), '');
assert.equal(payslipMonthInput('Invalid 2026'), '');
assert.match(payslipMonthInput(currentPayslipMonth()), /^\d{4}-\d{2}$/);
console.log('Salary month defaults and stored month compatibility verified.');
