import Fastify from 'fastify';
import LevelDB from '@fastify/leveldb';
import playerRoutes from './src/routes/player.js';
import gameRoutes from './src/routes/game.js';
import tableRoutes from './src/routes/table.js';
import roundRoutes from './src/routes/round.js';

const fastify = Fastify({
    logger: true
});

fastify.register(
    LevelDB,
    { name: 'db' }
);

fastify.register(playerRoutes, { prefix: '/players' });
fastify.register(gameRoutes, { prefix: '/games' });
fastify.register(tableRoutes, { prefix: '/tables' });
fastify.register(roundRoutes, { prefix: '/rounds' });

fastify.get('/test', async (req, res) => {
    const test = await fastify.level.db.get(req.query.key);
    const jso = JSON.parse(test);
    return jso;
});

fastify.post('/test', async (req, res) => {
    console.log(this)
    await fastify.level.db.put(req.body.key, JSON.stringify(req.body.value));
    return { status: 'ok' };
});

fastify.listen({ port: 3000 }, (err, address) => {
    if (err) {
        fastify.log.error(err);
        process.exit(1);
    }
})