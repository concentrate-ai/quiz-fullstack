import { z } from 'zod';
import { roleSchema, statusSchema } from './common';

export const teacherGroupCreateSchema = z.object({
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(1000).optional(),
});

export const teacherGroupUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(120).optional(),
    description: z.string().trim().max(1000).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

export const userCreateSchema = z.object({
  email: z.string().trim().email(),
  name: z.string().trim().min(1).max(160),
  password: z.string().min(8).max(200).optional(),
  role: roleSchema,
  teacherGroupId: z.string().uuid().nullable().optional(),
  status: statusSchema.optional(),
});

export const userUpdateSchema = z
  .object({
    email: z.string().trim().email().optional(),
    name: z.string().trim().min(1).max(160).optional(),
    password: z.string().min(8).max(200).optional(),
    role: roleSchema.optional(),
    teacherGroupId: z.string().uuid().nullable().optional(),
    status: statusSchema.optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

export const listUsersQuerySchema = z.object({
  role: roleSchema.optional(),
  status: statusSchema.optional(),
});

export const statusBodySchema = z.object({
  status: statusSchema,
});

export type TeacherGroupCreateInput = z.infer<typeof teacherGroupCreateSchema>;
export type TeacherGroupUpdateInput = z.infer<typeof teacherGroupUpdateSchema>;
export type UserCreateInput = z.infer<typeof userCreateSchema>;
export type UserUpdateInput = z.infer<typeof userUpdateSchema>;
export type ListUsersFilter = z.infer<typeof listUsersQuerySchema>;
