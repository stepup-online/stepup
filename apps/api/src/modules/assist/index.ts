export const assistRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'assist' };
  });
};