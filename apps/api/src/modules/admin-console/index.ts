export const adminconsoleRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'admin-console' };
  });
};