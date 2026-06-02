export const salonRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'salon' };
  });
};