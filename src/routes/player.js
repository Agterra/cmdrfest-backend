import { v4 as uuidv4 } from 'uuid';

export default async function playerRoutes(fastify, options) {
    const dbKey = 'players';

    // List all players
    fastify.get('/', async (request, reply) => {
        return await _getPlayers();
    });

    // Get a specific player by ID
    fastify.get('/:id', async (request, reply) => {
        const { id } = request.params;
        const players = await _getPlayers();
        const player = players.find(p => p.id === id);
        if (player === undefined) {
            reply.code(404);
            return { error: "no player found" };
        }
        return { player };
    });

    // Add a new player
    fastify.post('/', async (request, reply) => {
        const { name } = request.body;
        const players = await _getPlayers();
        const newPlayer = {
            id: uuidv4(),
            name,
            score: {
                round_one: 0,
                round_two: 0
            }
        };
        players.push(newPlayer);
        await _savePlayers(players);
        reply.code(201);
        return;
    });

    // Update/rename a player
    fastify.put('/:id', async (request, reply) => {
        const { id } = request.params;
        const { name } = request.body;
        const players = await _getPlayers();
        const index = players.findIndex(p => p.id == id);
        let updated = 0;
        if (id != -1) {
            players[index].name = name;
            updated = 1;
        }
        await _savePlayers(players);
        return { updatedRows: updated };
    });

    // Remove a player
    fastify.delete('/:id', async (request, reply) => {
        const { id } = request.params;
        const players = await _getPlayers();
        const updatedList = players.filter(p => p.id != id);
        await _savePlayers(updatedList);
        return { updatedRows: players.length - updatedList.length };
    });

    // Get player score
    fastify.get('/:id/score', async (request, reply) => {
        const { id } = request.params;
        const players = await _getPlayers();
        const player = players.find(p => p.id == id);
        if (player == undefined) {
            reply.code(404);
            return;
        }
        return { score: player.score };
    });

    // Set player score
    fastify.patch('/:id/score', async (request, reply) => {
        const { id } = request.params;
        const { score } = request.body;
        const players = await _getPlayers();
        const index = players.findIndex(p => p.id == id);
        let updated = 0;
        if (id != -1) {
            players[index].score = score;
            updated = 1;
        }
        await _savePlayers(players);
        return { updatedRows: updated };
    });

    async function _getPlayers() {
        try {
            const players = await fastify.level.db.get(dbKey);
            return JSON.parse(players);
        } catch (err) {
            console.log(err);
            return [];
        }
    }

    async function _savePlayers(players) {
        await fastify.level.db.put(dbKey, JSON.stringify(players));
    }
}
