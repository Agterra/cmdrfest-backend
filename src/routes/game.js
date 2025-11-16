import { v4 as uuidv4 } from 'uuid';

export default async function gameRoutes(fastify, options) {
    const dbKey = 'games';

    // List all games
    fastify.get('/', async (request, reply) => {
        return await _getGames();
    });

    // Get a specific game by ID
    fastify.get('/:id', async (request, reply) => {
        const { id } = request.params;
        const games = await _getGames();
        const game = games.find(g => g.id === id);
        if (game === undefined) {
            reply.code(404);
            return { error: "no game found" };
        }
        return { game };
    });

    // Add a new game
    fastify.post('/', async (request, reply) => {
        const { name } = request.body;
        const games = await _getGames();
        const newGame = {
            id: uuidv4(),
            name,
            tables: []
        };
        games.push(newGame);
        await _saveGames(games);
        reply.code(201);
        return;
    });

    // Update/rename a game
    fastify.put('/:id', async (request, reply) => {
        const { id } = request.params;
        const { name } = request.body;
        const games = await _getGames();
        const index = games.findIndex(g => g.id == id);
        let updated = 0;
        if (index != -1) {
            games[index].name = name;
            updated = 1;
        }
        await _saveGames(games);
        return { updatedRows: updated };
    });

    // Remove a game
    fastify.delete('/:id', async (request, reply) => {
        const { id } = request.params;
        const games = await _getGames();
        const updatedList = games.filter(g => g.id != id);
        await _saveGames(updatedList);
        return { updatedRows: games.length - updatedList.length };
    });

    // Get tables in a game
    fastify.get('/:id/tables', async (request, reply) => {
        const { id } = request.params;
        const games = await _getGames();
        const game = games.find(g => g.id == id);
        if (game == undefined) {
            reply.code(404);
            return { error: "no game found" };
        }
        return { tables: game.tables };
    });

    // Add a table to a game
    fastify.post('/:id/tables', async (request, reply) => {
        const { id } = request.params;
        const { tableId } = request.body;
        const games = await _getGames();
        const index = games.findIndex(g => g.id == id);
        let updated = 0;
        if (index != -1) {
            if (!games[index].tables.includes(tableId)) {
                games[index].tables.push(tableId);
                updated = 1;
            }
        }
        await _saveGames(games);
        return { updatedRows: updated };
    });

    // Remove a table from a game
    fastify.delete('/:id/tables/:tableId', async (request, reply) => {
        const { id, tableId } = request.params;
        const games = await _getGames();
        const index = games.findIndex(g => g.id == id);
        let updated = 0;
        if (index != -1) {
            const tableIndex = games[index].tables.indexOf(tableId);
            if (tableIndex !== -1) {
                games[index].tables.splice(tableIndex, 1);
                updated = 1;
            }
        }
        await _saveGames(games);
        return { updatedRows: updated };
    });

    async function _getGames() {
        try {
            const games = await fastify.level.db.get(dbKey);
            return JSON.parse(games);
        } catch (err) {
            console.log(err);
            return [];
        }
    }

    async function _saveGames(games) {
        await fastify.level.db.put(dbKey, JSON.stringify(games));
    }
}
