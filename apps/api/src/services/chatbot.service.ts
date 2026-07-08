import { sql } from 'kysely';
import type { AppContext } from '../context';
import { env } from '../config/env';
import { AppError } from '../errors';
import type { PublicUser } from './mappers';
import type { ChatMessage, ChatRequestInput } from '../schemas/chatbot.schema';

const ANTHROPIC_URL = 'https://api.anthropic.com/v1/messages';
const ANTHROPIC_VERSION = '2023-06-01';

export interface ChatResult {
  answer: string;
  grounded: boolean;
}

async function gatherContext(
  ctx: AppContext,
  user: PublicUser
): Promise<string> {
  const lines: string[] = [`The user is ${user.name}, a ${user.role}.`];

  if (user.role === 'student') {
    const classes = await ctx.db
      .selectFrom('enrollments')
      .innerJoin('classes', 'classes.id', 'enrollments.class_id')
      .innerJoin('users', 'users.id', 'classes.teacher_id')
      .select(['classes.name as name', 'users.name as teacher'])
      .where('enrollments.student_id', '=', user.id)
      .execute();
    lines.push(
      classes.length
        ? `Enrolled classes: ${classes
            .map((c) => `${c.name} (taught by ${c.teacher})`)
            .join('; ')}.`
        : 'The student is not enrolled in any classes yet.'
    );

    const pending = await ctx.db
      .selectFrom('assignments')
      .innerJoin('enrollments', 'enrollments.class_id', 'assignments.class_id')
      .leftJoin('submissions', (join) =>
        join
          .onRef('submissions.assignment_id', '=', 'assignments.id')
          .on('submissions.student_id', '=', user.id)
      )
      .select(sql<number>`count(*)`.as('count'))
      .where('enrollments.student_id', '=', user.id)
      .where('assignments.published', '=', true)
      .where('submissions.id', 'is', null)
      .executeTakeFirst();
    lines.push(`Assignments awaiting submission: ${pending?.count ?? 0}.`);
  } else if (user.role === 'teacher') {
    const classes = await ctx.db
      .selectFrom('classes')
      .select(['id', 'name'])
      .where('teacher_id', '=', user.id)
      .execute();
    lines.push(
      classes.length
        ? `Classes taught: ${classes.map((c) => c.name).join(', ')}.`
        : 'The teacher has not created any classes yet.'
    );

    const ungraded = await ctx.db
      .selectFrom('submissions')
      .innerJoin('assignments', 'assignments.id', 'submissions.assignment_id')
      .innerJoin('classes', 'classes.id', 'assignments.class_id')
      .select(sql<number>`count(*)`.as('count'))
      .where('classes.teacher_id', '=', user.id)
      .where('submissions.grade', 'is', null)
      .executeTakeFirst();
    lines.push(`Submissions awaiting grading: ${ungraded?.count ?? 0}.`);
  } else {
    const counts = await ctx.db
      .selectFrom('users')
      .select(['role', sql<number>`count(*)`.as('count')])
      .groupBy('role')
      .execute();
    lines.push(
      `Platform users: ${counts
        .map((c) => `${c.count} ${c.role}(s)`)
        .join(', ')}.`
    );
  }

  return lines.join('\n');
}

function buildSystemPrompt(user: PublicUser, context: string): string {
  return [
    'You are the in-app assistant for the Concentrate School Portal, a',
    'Canvas-style platform for schools. Answer questions about how the portal',
    'works and about the specific data below. Be concise and friendly. If a',
    'question falls outside the portal or the provided context, say so instead',
    'of inventing an answer.',
    '',
    `Current user role: ${user.role}.`,
    'Context about the current user:',
    context,
  ].join('\n');
}

async function callAnthropic(
  system: string,
  history: ChatMessage[],
  question: string
): Promise<string> {
  const e = env();
  const response = await fetch(ANTHROPIC_URL, {
    method: 'POST',
    headers: {
      'x-api-key': e.ANTHROPIC_API_KEY,
      'anthropic-version': ANTHROPIC_VERSION,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      model: e.CHATBOT_MODEL,
      max_tokens: 1024,
      system,
      messages: [
        ...history.map((m) => ({ role: m.role, content: m.content })),
        { role: 'user', content: question },
      ],
    }),
  });

  if (!response.ok) {
    throw new AppError(
      502,
      'CHATBOT_UPSTREAM_ERROR',
      'The assistant is temporarily unavailable, please try again later'
    );
  }

  const data = (await response.json()) as {
    content?: Array<{ type: string; text?: string }>;
  };
  const text = (data.content ?? [])
    .filter((block) => block.type === 'text')
    .map((block) => block.text ?? '')
    .join('')
    .trim();

  return text || 'I was unable to generate a response.';
}

// Offline fallback used when no API key is configured.
function stubAnswer(user: PublicUser, context: string): string {
  return [
    `Hi ${user.name}! The live assistant is not configured in this`,
    'environment, but here is a snapshot of your portal:',
    '',
    context,
    '',
    'Set ANTHROPIC_API_KEY to enable conversational answers.',
  ].join('\n');
}

export async function chat(
  ctx: AppContext,
  user: PublicUser,
  input: ChatRequestInput
): Promise<ChatResult> {
  const context = await gatherContext(ctx, user);

  if (!env().chatbotEnabled) {
    return { answer: stubAnswer(user, context), grounded: false };
  }

  const system = buildSystemPrompt(user, context);
  const answer = await callAnthropic(
    system,
    input.history ?? [],
    input.message
  );
  return { answer, grounded: true };
}
