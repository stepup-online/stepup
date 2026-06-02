export const pagesenseRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'page-sense' };
  });
};