export const automateRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'automate' };
  });
};