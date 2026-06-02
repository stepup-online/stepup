export const contractsRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'contracts' };
  });
};