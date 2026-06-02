export const sheetRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'sheet' };
  });
};