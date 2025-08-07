import http from 'http';
import app from './app.js';
import { env } from './shared/env.js';
const port = env.PORT ?? 3001;
app.set('port', port);
const server = http.createServer(app);
server.listen(port, () => {
    // eslint-disable-next-line no-console
    console.info(`Server listening on http://localhost:${port}`);
});
function shutdown(signal) {
    // eslint-disable-next-line no-console
    console.info(`${signal} received. Shutting down...`);
    server.close(() => {
        // eslint-disable-next-line no-console
        console.info('HTTP server closed.');
        process.exit(0);
    });
    // Force exit after 10s
    setTimeout(() => process.exit(1), 10_000).unref();
}
['SIGINT', 'SIGTERM'].forEach((sig) => {
    process.on(sig, () => shutdown(sig));
});
//# sourceMappingURL=index.js.map