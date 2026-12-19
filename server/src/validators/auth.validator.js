import { z } from 'zod';

export const registerSchema = z.object({
  name: z
    .string({ required_error: 'Please enter your name.' })
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(120, 'Name must be 120 characters or fewer.'),
  email: z
    .string({ required_error: 'Please enter your email address.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.'),
  password: z
    .string({ required_error: 'Please enter a password.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128, 'Password must be 128 characters or fewer.'),
  role: z.enum(['patient', 'doctor']).optional().default('patient'),
});

export const loginSchema = z.object({
  email: z
    .string({ required_error: 'Please enter your email address.' })
    .trim()
    .toLowerCase()
    .email('Please enter a valid email address.'),
  password: z
    .string({ required_error: 'Please enter your password.' })
    .min(1, 'Please enter your password.'),
});

export function validateWithZod(schema, payload) {
  const result = schema.safeParse(payload);
  if (result.success) {
    return { data: result.data, error: null, details: null };
  }
  const details = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0] || 'form';
    if (!details[field]) {
      details[field] = issue.message;
    }
  }
  return {
    data: null,
    error: result.error.issues[0]?.message || 'Validation failed.',
    details,
  };
}
