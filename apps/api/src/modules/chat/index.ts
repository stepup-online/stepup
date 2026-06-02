export const chatRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'chat' };
  });
};