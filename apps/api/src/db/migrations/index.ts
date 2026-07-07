import { type Kysely, type Migration, sql } from 'kysely';

/**
 * Migrations are registered as a static, ordered map rather than read from
 * disk. This keeps them working identically under `vite-node` (dev) and the
 * compiled `dist/` output (production) without any path resolution surprises.
 */

const initialSchema: Migration = {
  async up(db: Kysely<unknown>): Promise<void> {
    await db.schema
      .createTable('teacher_groups')
      .addColumn('id', 'uuid', (col) =>
        col.primaryKey().defaultTo(sql`gen_random_uuid()`)
      )
      .addColumn('name', 'text', (col) => col.notNull().unique())
      .addColumn('description', 'text')
      .addColumn('created_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addColumn('updated_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .execute();

    await db.schema
      .createTable('users')
      .addColumn('id', 'uuid', (col) =>
        col.primaryKey().defaultTo(sql`gen_random_uuid()`)
      )
      .addColumn('email', 'text', (col) => col.notNull().unique())
      .addColumn('name', 'text', (col) => col.notNull())
      .addColumn('role', 'text', (col) => col.notNull())
      .addColumn('status', 'text', (col) => col.notNull().defaultTo('active'))
      .addColumn('password_hash', 'text')
      .addColumn('oauth_provider', 'text')
      .addColumn('oauth_subject', 'text')
      .addColumn('teacher_group_id', 'uuid', (col) =>
        col.references('teacher_groups.id').onDelete('set null')
      )
      .addColumn('created_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addColumn('updated_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addCheckConstraint(
        'users_role_check',
        sql`role in ('admin', 'teacher', 'student')`
      )
      .addCheckConstraint(
        'users_status_check',
        sql`status in ('active', 'suspended')`
      )
      .addUniqueConstraint('users_oauth_identity_unique', [
        'oauth_provider',
        'oauth_subject',
      ])
      .execute();

    await db.schema
      .createTable('classes')
      .addColumn('id', 'uuid', (col) =>
        col.primaryKey().defaultTo(sql`gen_random_uuid()`)
      )
      .addColumn('name', 'text', (col) => col.notNull())
      .addColumn('description', 'text')
      .addColumn('teacher_id', 'uuid', (col) =>
        col.notNull().references('users.id').onDelete('cascade')
      )
      .addColumn('created_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addColumn('updated_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .execute();

    await db.schema
      .createTable('enrollments')
      .addColumn('id', 'uuid', (col) =>
        col.primaryKey().defaultTo(sql`gen_random_uuid()`)
      )
      .addColumn('class_id', 'uuid', (col) =>
        col.notNull().references('classes.id').onDelete('cascade')
      )
      .addColumn('student_id', 'uuid', (col) =>
        col.notNull().references('users.id').onDelete('cascade')
      )
      .addColumn('created_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addUniqueConstraint('enrollments_class_student_unique', [
        'class_id',
        'student_id',
      ])
      .execute();

    await db.schema
      .createTable('assignments')
      .addColumn('id', 'uuid', (col) =>
        col.primaryKey().defaultTo(sql`gen_random_uuid()`)
      )
      .addColumn('class_id', 'uuid', (col) =>
        col.notNull().references('classes.id').onDelete('cascade')
      )
      .addColumn('title', 'text', (col) => col.notNull())
      .addColumn('description', 'text')
      .addColumn('due_at', 'timestamptz')
      .addColumn('points_possible', 'integer', (col) =>
        col.notNull().defaultTo(100)
      )
      .addColumn('published', 'boolean', (col) =>
        col.notNull().defaultTo(false)
      )
      .addColumn('created_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addColumn('updated_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addCheckConstraint(
        'assignments_points_positive',
        sql`points_possible > 0`
      )
      .execute();

    await db.schema
      .createTable('submissions')
      .addColumn('id', 'uuid', (col) =>
        col.primaryKey().defaultTo(sql`gen_random_uuid()`)
      )
      .addColumn('assignment_id', 'uuid', (col) =>
        col.notNull().references('assignments.id').onDelete('cascade')
      )
      .addColumn('student_id', 'uuid', (col) =>
        col.notNull().references('users.id').onDelete('cascade')
      )
      .addColumn('content', 'text', (col) => col.notNull())
      .addColumn('submitted_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addColumn('grade', 'numeric(6, 2)')
      .addColumn('feedback', 'text')
      .addColumn('graded_at', 'timestamptz')
      .addColumn('graded_by', 'uuid', (col) =>
        col.references('users.id').onDelete('set null')
      )
      .addColumn('created_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addColumn('updated_at', 'timestamptz', (col) =>
        col.notNull().defaultTo(sql`now()`)
      )
      .addUniqueConstraint('submissions_assignment_student_unique', [
        'assignment_id',
        'student_id',
      ])
      .addCheckConstraint('submissions_grade_range', sql`grade >= 0`)
      .execute();

    // Hot-path indexes for the access patterns the services rely on.
    await db.schema
      .createIndex('idx_users_role')
      .on('users')
      .column('role')
      .execute();
    await db.schema
      .createIndex('idx_users_teacher_group')
      .on('users')
      .column('teacher_group_id')
      .execute();
    await db.schema
      .createIndex('idx_classes_teacher')
      .on('classes')
      .column('teacher_id')
      .execute();
    await db.schema
      .createIndex('idx_enrollments_student')
      .on('enrollments')
      .column('student_id')
      .execute();
    await db.schema
      .createIndex('idx_assignments_class')
      .on('assignments')
      .column('class_id')
      .execute();
    await db.schema
      .createIndex('idx_submissions_assignment')
      .on('submissions')
      .column('assignment_id')
      .execute();
    await db.schema
      .createIndex('idx_submissions_student')
      .on('submissions')
      .column('student_id')
      .execute();
  },

  async down(db: Kysely<unknown>): Promise<void> {
    await db.schema.dropTable('submissions').ifExists().execute();
    await db.schema.dropTable('assignments').ifExists().execute();
    await db.schema.dropTable('enrollments').ifExists().execute();
    await db.schema.dropTable('classes').ifExists().execute();
    await db.schema.dropTable('users').ifExists().execute();
    await db.schema.dropTable('teacher_groups').ifExists().execute();
  },
};

export const migrations: Record<string, Migration> = {
  '001_initial_schema': initialSchema,
};
