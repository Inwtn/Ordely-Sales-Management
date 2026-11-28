import { describe, expect, it } from 'vitest';
import { normalizePhone } from './phone.js';
import { searchKey } from './search.js';

describe('searchKey', () => {
  it.each([
    ['João', 'joao'],
    ["  Joana D'Ávila ", 'joana d avila'],
    ['iPhone-15 (128 GB)', 'iphone 15 128 gb'],
    ['¡!?', ''],
  ])('normalizes %s', (input, expected) => expect(searchKey(input)).toBe(expected));
});

describe('normalizePhone', () => {
  it.each([
    ['(45) 99988-7766', '+5545999887766'],
    ['45 3025-1000', '+554530251000'],
    ['+595 981 123456', '+595981123456'],
    ['55 45 99988-7766', '+5545999887766'],
    ['3025-1000', '30251000'],
    ['sem número', null],
  ])('normalizes %s', (input, expected) => expect(normalizePhone(input)).toBe(expected));
});
