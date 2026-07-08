import type { FastifyInstance } from 'fastify';
import type { AppContext } from '../context';
import { parse } from '../utils/validation';
import { chatRequestSchema } from '../schemas/chatbot.schema';
import { chat } from '../services/chatbot.service';

export async function chatbotRoutes(app: FastifyInstance): Promise<void> {
  const ctx: AppContext = { db: app.db, redis: app.redis };
  app.addHook('preHandler', app.authenticate);

  app.post('/', async (request) => {
    const input = parse(chatRequestSchema, request.body);
    return chat(ctx, request.user!, input);
  });
}
