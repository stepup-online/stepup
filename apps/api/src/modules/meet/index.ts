export const meetRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'meet' };
  });
};