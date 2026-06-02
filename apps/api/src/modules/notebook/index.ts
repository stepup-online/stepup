export const notebookRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'notebook' };
  });
};