export const constructionRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'construction' };
  });
};