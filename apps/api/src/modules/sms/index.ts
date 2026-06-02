export const smsRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'sms' };
  });
};