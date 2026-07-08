import Fastify, { type FastifyInstance } from 'fastify';
import cookie from '@fastify/cookie';
import cors from '@fastify/cors';
import type { AppContext } from './context';
import { env } from './config/env';
import { BadRequestError } from './errors';
import { setupAuth } from './plugins/auth';
import { registerErrorHandler } from './plugins/error-handler';
import { healthRoutes } from './routes/health.routes';
import { authRoutes } from './routes/auth.routes';
import { adminRoutes } from './routes/admin.routes';
import { teacherRoutes } from './routes/teacher.routes';
import { studentRoutes } from './routes/student.routes';
import { statsRoutes } from './routes/stats.routes';
import { chatbotRoutes } from './routes/chatbot.routes';

export async function buildApp(ctx: AppContext): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env().isTest ? false : { level: 'info' },
    trustProxy: true,
  });

  await app.register(cookie);
  await app.register(cors, {
    origin: env().corsOrigins,
    credentials: true,
  });

  app.addContentTypeParser(
    'application/json',
    { parseAs: 'string' },
    (_request, raw, done) => {
      const text = raw as string;
      if (text.length === 0) {
        done(null, undefined);
        return;
      }
      try {
        done(null, JSON.parse(text));
      } catch {
        done(new BadRequestError('Invalid JSON body'), undefined);
      }
    }
  );

  app.decorate('db', ctx.db);
  app.decorate('redis', ctx.redis);
  setupAuth(app, ctx);
  registerErrorHandler(app);

  await app.register(healthRoutes);
  await app.register(authRoutes, { prefix: '/api/auth' });
  await app.register(adminRoutes, { prefix: '/api/admin' });
  await app.register(teacherRoutes, { prefix: '/api/teacher' });
  await app.register(studentRoutes, { prefix: '/api/student' });
  await app.register(statsRoutes, { prefix: '/api/v0/stats' });
  await app.register(chatbotRoutes, { prefix: '/api/chatbot' });

  return app;
}
