export const flowRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'flow' };
  });
};