import { sql } from 'kysely';
import { closeDb, getDb } from './index';
import { closeRedis, getRedis } from '../redis';
import { migrateToLatest } from './migrator';
import type { AppContext } from '../context';
import { createTeacherGroup, createUser } from '../services/admin.service';
import {
  createAssignment,
  createClass,
  enrollStudent,
  gradeSubmission,
} from '../services/teacher.service';
import { submitAssignment } from '../services/student.service';

const PASSWORD = 'Password123!';

async function reset(ctx: AppContext): Promise<void> {
  await sql`truncate table submissions, assignments, enrollments, classes, users, teacher_groups restart identity cascade`.execute(
    ctx.db
  );
}

async function main(): Promise<void> {
  const ctx: AppContext = { db: getDb(), redis: getRedis() };

  const { error } = await migrateToLatest(ctx.db);
  if (error) {
    throw error;
  }
  await reset(ctx);

  const scienceDept = await createTeacherGroup(ctx, {
    name: 'Science Department',
    description: 'Physics, Chemistry and Biology teachers',
  });

  await createUser(ctx, {
    email: 'admin@school.test',
    name: 'Ada Admin',
    password: PASSWORD,
    role: 'admin',
  });

  const teacher = await createUser(ctx, {
    email: 'teacher@school.test',
    name: 'Terry Teacher',
    password: PASSWORD,
    role: 'teacher',
    teacherGroupId: scienceDept.id,
  });

  const students = await Promise.all(
    [
      ['alice@school.test', 'Alice Nguyen'],
      ['bob@school.test', 'Bob Martinez'],
      ['carol@school.test', 'Carol Smith'],
    ].map(([email, name]) =>
      createUser(ctx, {
        email: email as string,
        name: name as string,
        password: PASSWORD,
        role: 'student',
      })
    )
  );

  const physics = await createClass(ctx, teacher.id, {
    name: 'Physics 101',
    description: 'Introduction to classical mechanics',
  });

  for (const s of students) {
    await enrollStudent(ctx, teacher.id, physics.id, { studentId: s.id });
  }

  const homework = await createAssignment(ctx, teacher.id, physics.id, {
    title: "Newton's Laws Worksheet",
    description: 'Answer all questions on the three laws of motion.',
    pointsPossible: 100,
    published: true,
  });

  // Two students submit; one of them gets graded.
  const [alice, bob] = students;
  const aliceSubmission = await submitAssignment(ctx, alice!.id, homework.id, {
    content: 'F = ma. Every action has an equal and opposite reaction...',
  });
  await submitAssignment(ctx, bob!.id, homework.id, {
    content: 'An object in motion stays in motion...',
  });

  await gradeSubmission(ctx, teacher.id, aliceSubmission.id, {
    grade: 92,
    feedback: 'Excellent work — clear worked examples.',
  });

  console.log(
    '✓ Seed complete. Demo credentials (password for all):',
    PASSWORD
  );
  console.log('  admin:   admin@school.test');
  console.log('  teacher: teacher@school.test');
  console.log(
    '  student: alice@school.test / bob@school.test / carol@school.test'
  );

  await closeRedis();
  await closeDb();
}

main().catch(async (err) => {
  console.error('Seed failed:', err);
  await closeRedis();
  await closeDb();
  process.exit(1);
});
