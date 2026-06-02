export const bookingRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'booking' };
  });
};