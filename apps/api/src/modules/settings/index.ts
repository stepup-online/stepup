export const settingsRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'settings' };
  });
};