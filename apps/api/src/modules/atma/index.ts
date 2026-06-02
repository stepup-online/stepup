export const atmaRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'atma' };
  });
};