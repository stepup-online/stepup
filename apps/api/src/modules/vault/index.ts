export const vaultRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'vault' };
  });
};