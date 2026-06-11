import { setupServer } from 'msw/node';

// Shared msw server for adapter unit tests.
// Call server.listen({ onUnhandledRequest: 'error' }) in beforeAll.
// Call server.resetHandlers() in afterEach.
// Call server.close() in afterAll.
export const server = setupServer();
