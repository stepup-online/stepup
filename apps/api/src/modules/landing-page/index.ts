export const landingpageRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'landing-page' };
  });
};