let ioInstance = null;

/**
 * Registers the initialized Socket.io server instance for services and controllers.
 */
export const setSocketIO = (io) => {
  ioInstance = io || null;
};

/**
 * Returns the active Socket.io server instance, or null in test/serverless environments.
 */
export const getSocketIO = () => ioInstance;
