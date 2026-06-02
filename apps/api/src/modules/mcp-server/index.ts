export const mcpserverRoutes = async (fastify: any) => {
  fastify.get('/', async () => {
    return { status: 'ok', module: 'mcp-server' };
  });
};