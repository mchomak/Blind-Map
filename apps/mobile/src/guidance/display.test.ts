import { expect, it } from 'vitest';
import { isWithdrawnError, showActiveInstruction } from './policy';
it('recognizes withdrawn HTTP responses', () => {
 expect(isWithdrawnError(new Error('HTTP 404'))).toBe(true);
 expect(isWithdrawnError(new Error('HTTP 410'))).toBe(true);
 expect(isWithdrawnError(new Error('HTTP 500'))).toBe(false);
});
it('hides live commands while physical position is unconfirmed', () => {
 expect(showActiveInstruction(false,true)).toBe(false);
 expect(showActiveInstruction(false,false)).toBe(true);
 expect(showActiveInstruction(true,true)).toBe(true);
});
