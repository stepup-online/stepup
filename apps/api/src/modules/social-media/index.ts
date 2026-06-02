export const socialmediaRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'social-media' };
  });
};