export const restaurantRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'restaurant' };
  });
};