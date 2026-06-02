export const cafirmRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'ca-firm' };
  });
};