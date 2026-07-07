import { z } from 'zod';

export const idParamSchema = z.object({
  id: z.string().uuid(),
});

export const roleSchema = z.enum(['admin', 'teacher', 'student']);
export const statusSchema = z.enum(['active', 'suspended']);

export type IdParam = z.infer<typeof idParamSchema>;
