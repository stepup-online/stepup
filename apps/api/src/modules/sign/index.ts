export const signRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'sign' };
  });
};