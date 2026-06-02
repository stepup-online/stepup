export const webinarRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'webinar' };
  });
};