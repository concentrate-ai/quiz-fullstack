import { z } from 'zod';

export const submitAssignmentSchema = z.object({
  content: z.string().trim().min(1).max(20000),
});

export type SubmitAssignmentInput = z.infer<typeof submitAssignmentSchema>;
