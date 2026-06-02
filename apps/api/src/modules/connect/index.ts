export const connectRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'connect' };
  });
};