import { z } from 'zod';

export const classCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(2000).optional(),
});

export const classUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(160).optional(),
    description: z.string().trim().max(2000).nullable().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

export const enrollStudentSchema = z
  .object({
    studentId: z.string().uuid().optional(),
    email: z.string().trim().email().optional(),
  })
  .refine((obj) => Boolean(obj.studentId) !== Boolean(obj.email), {
    message: 'Provide exactly one of studentId or email',
  });

export const assignmentCreateSchema = z.object({
  title: z.string().trim().min(1).max(200),
  description: z.string().trim().max(5000).optional(),
  dueAt: z.coerce.date().nullable().optional(),
  pointsPossible: z.number().int().positive().max(1000).optional(),
  published: z.boolean().optional(),
});

export const assignmentUpdateSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    dueAt: z.coerce.date().nullable().optional(),
    pointsPossible: z.number().int().positive().max(1000).optional(),
    published: z.boolean().optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field must be provided',
  });

export const gradeSubmissionSchema = z.object({
  grade: z.number().min(0),
  feedback: z.string().trim().max(5000).optional(),
});

export type ClassCreateInput = z.infer<typeof classCreateSchema>;
export type ClassUpdateInput = z.infer<typeof classUpdateSchema>;
export type EnrollStudentInput = z.infer<typeof enrollStudentSchema>;
export type AssignmentCreateInput = z.infer<typeof assignmentCreateSchema>;
export type AssignmentUpdateInput = z.infer<typeof assignmentUpdateSchema>;
export type GradeSubmissionInput = z.infer<typeof gradeSubmissionSchema>;
