export const directoryRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'directory' };
  });
};