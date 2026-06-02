export const websitebuilderRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'website-builder' };
  });
};