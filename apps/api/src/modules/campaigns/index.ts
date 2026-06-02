export const campaignsRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'campaigns' };
  });
};