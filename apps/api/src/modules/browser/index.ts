export const browserRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'browser' };
  });
};