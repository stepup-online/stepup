export const eventsRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'events' };
  });
};