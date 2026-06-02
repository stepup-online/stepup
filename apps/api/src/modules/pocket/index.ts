export const pocketRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'pocket' };
  });
};