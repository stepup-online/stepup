export const lensRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'lens' };
  });
};