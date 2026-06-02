export const mobileappRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'mobile-app' };
  });
};