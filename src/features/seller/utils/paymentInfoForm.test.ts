import assert from 'node:assert/strict';
import { test } from 'node:test';

import { buildPaymentInfoPayload, validatePaymentInfoForm, type PaymentInfoFormValues } from './sellerSetupForms';

const filled: PaymentInfoFormValues = {
  accountHolderName: 'Ada Obi',
  accountNumber: '0123456789',
  bankName: 'GTBank',
  swiftCode: '',
  ibanNumber: '',
};

test('bank details for paying by hand need the name, number and bank, like the website', () => {
  assert.deepEqual(validatePaymentInfoForm(filled), {});
  assert.deepEqual(
    validatePaymentInfoForm({ ...filled, accountHolderName: ' ', accountNumber: '', bankName: '' }),
    {
      accountHolderName: "Enter the account holder's name",
      accountNumber: 'Enter the account number',
      bankName: 'Enter the bank name',
    },
  );
  assert.equal(validatePaymentInfoForm({ ...filled, accountNumber: '0123-456' }).accountNumber, 'Use numbers only');
  assert.equal(validatePaymentInfoForm({ ...filled, swiftCode: 'GTB-NGLA' }).swiftCode, 'Use letters and numbers only');
});

test('numbers pasted in groups are accepted and saved without spaces', () => {
  const grouped = { ...filled, accountNumber: ' 0123 4567 89 ', swiftCode: 'GTBI NGLA', ibanNumber: 'GB29 NWBK 6016' };
  assert.deepEqual(validatePaymentInfoForm(grouped), {});
  const [saved] = buildPaymentInfoPayload(grouped).paymentInfo;
  assert.equal(saved.accountNumber, '0123456789');
  assert.equal(saved.swiftCode, 'GTBINGLA');
  assert.equal(saved.ibanNumber, 'GB29NWBK6016');
});
