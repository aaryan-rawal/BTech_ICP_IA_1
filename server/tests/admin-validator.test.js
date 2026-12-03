import { describe, expect, it } from 'vitest';
import {
  adminTemplateIdParamsSchema,
  adminTemplateUpdateSchema,
} from '../src/validators/admin.validator.js';

describe('admin template validation', () => {
  it('accepts known template ids and rejects unknown ones', () => {
    expect(adminTemplateIdParamsSchema.safeParse({ id: 'minimal' }).success).toBe(true);
    expect(adminTemplateIdParamsSchema.safeParse({ id: 'custom' }).success).toBe(false);
  });

  it('accepts supported template edits and rejects empty or invalid updates', () => {
    expect(adminTemplateUpdateSchema.safeParse({ isActive: false }).success).toBe(true);
    expect(
      adminTemplateUpdateSchema.safeParse({ defaultTheme: { accent: '#ABCDEF' } }).success,
    ).toBe(true);
    expect(adminTemplateUpdateSchema.safeParse({}).success).toBe(false);
    expect(adminTemplateUpdateSchema.safeParse({ isActive: 'false' }).success).toBe(false);
    expect(adminTemplateUpdateSchema.safeParse({ unexpected: true }).success).toBe(false);
  });
});
