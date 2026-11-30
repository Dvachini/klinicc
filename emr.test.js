import assert from 'node:assert/strict';
import test from 'node:test';

import { cleanClinicalNote, cleanDentalChart, cleanPatient, cleanPayment } from './emr.js';

test('patient validation trims fields and rejects missing identity', () => {
  assert.deepEqual(cleanPatient({ name: '  Ahmad Ali  ', phone: '0123456789', dateOfBirth: '1990-01-02' }), {
    name: 'Ahmad Ali', phone: '0123456789', email: '', idNumber: '', dateOfBirth: new Date('1990-01-02T00:00:00.000Z'), address: '', allergies: '', medicalAlerts: '',
  });
  assert.throws(() => cleanPatient({ name: 'A', phone: '' }), /Nama pesakit|Telefon/);
  assert.throws(() => cleanPatient({ name: { value: 'Ahmad' }, phone: '0123456789' }), /Nama pesakit/);
  assert.throws(() => cleanPatient({ name: 'Ahmad Ali', phone: '0123456789', allergies: 'x'.repeat(501) }), /Alergi/);
  assert.throws(() => cleanPatient({ name: 'Ahmad Ali', phone: '0123456789', dateOfBirth: '2023-02-31' }), /Tarikh lahir/);
  assert.throws(() => cleanPatient({ name: 'Ahmad Ali', phone: '0123456789', dateOfBirth: '2 January 1990' }), /Tarikh lahir/);
});

test('dental chart accepts tooth records and rejects unknown status', () => {
  assert.deepEqual(cleanDentalChart([{ tooth: '11', status: 'sound', surfaces: ['O', 'B'], note: 'normal' }]), [
    { tooth: '11', status: 'sound', surfaces: ['O', 'B'], note: 'normal' },
  ]);
  assert.equal(cleanDentalChart([{ tooth: '51', status: 'sound' }])[0].tooth, '51');
  assert.throws(() => cleanDentalChart([{ tooth: '11', status: 'sound' }, { tooth: '11', status: 'caries' }]), /berulang/);
  assert.throws(() => cleanDentalChart([{ tooth: '11', status: 'invented' }]), /Status gigi/);
  assert.throws(() => cleanDentalChart([{ tooth: '99', status: 'sound' }]), /Nombor gigi/);
  assert.throws(() => cleanDentalChart([null]), /Carta gigi/);
  assert.throws(() => cleanDentalChart([{ tooth: '11', status: 'sound', surfaces: [false] }]), /Permukaan gigi/);
});

test('clinical notes require assessment and plan and trim content', () => {
  assert.deepEqual(cleanClinicalNote({ subjective: ' pain ', objective: 'caries 36', assessment: 'Pulpitis', plan: 'Restore' }), {
    subjective: 'pain', objective: 'caries 36', assessment: 'Pulpitis', plan: 'Restore',
  });
  assert.throws(() => cleanClinicalNote({ assessment: 'valid assessment', plan: '' }), /Pelan rawatan/);
  assert.throws(() => cleanClinicalNote({ assessment: 'valid assessment', plan: 'x'.repeat(4001) }), /Pelan rawatan/);
  assert.throws(() => cleanClinicalNote({ assessment: ['Pulpitis'], plan: 'Restore' }), /Penilaian/);
});

test('payments accept positive ringgit amounts and known methods', () => {
  assert.deepEqual(cleanPayment({ amount: '50.00', method: 'cash', description: 'Consultation' }), {
    amountCents: 5000, method: 'cash', description: 'Consultation', reference: '',
  });
  assert.throws(() => cleanPayment({ amount: '0', method: 'cash' }), /Amaun/);
  assert.throws(() => cleanPayment({ amount: '10', method: 'crypto' }), /Kaedah/);
  assert.throws(() => cleanPayment({ amount: true, method: 'cash' }), /Amaun/);
  assert.throws(() => cleanPayment({ amount: '10.001', method: 'cash' }), /Amaun/);
  assert.throws(() => cleanPayment({ amount: '10', method: 'card', description: 'Visa 4111 1111 1111 1111' }), /Keterangan/);
  assert.throws(() => cleanPayment({ amount: '10', method: 'card', reference: 'CVV 123' }), /Rujukan/);
  assert.throws(() => cleanPayment({ amount: '10', method: 'card', description: 'Visa 4111.1111.1111.1111' }), /Keterangan/);
  assert.throws(() => cleanPayment({ amount: '10', method: 'card', reference: 'CVV is 123' }), /Rujukan/);
  assert.throws(() => cleanPayment({ amount: '10', method: 'cash', description: 'x'.repeat(301) }), /Keterangan/);
  assert.throws(() => cleanPayment({ amount: '10', method: 'cash', reference: '123' }), /Rujukan/);
});
