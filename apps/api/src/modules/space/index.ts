export const spaceRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'space' };
  });
};