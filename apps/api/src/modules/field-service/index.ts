export const fieldserviceRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'field-service' };
  });
};