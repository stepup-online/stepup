export const realestateRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'real-estate' };
  });
};