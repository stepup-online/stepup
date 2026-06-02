export const surveyRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'survey' };
  });
};