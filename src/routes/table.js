import { v4 as uuidv4 } from 'uuid';

export default async function tableRoutes(fastify, options) {
    const dbKey = 'tables';

    // List all tables
    fastify.get('/', async (request, reply) => {
        return await _getTables();
    });

    // Get a specific table by ID
    fastify.get('/:id', async (request, reply) => {
        const { id } = request.params;
        const tables = await _getTables();
        const table = tables.find(t => t.id === id);
        if (table === undefined) {
            reply.code(404);
            return { error: "no table found" };
        }
        return { table };
    });

    // Add a new table
    fastify.post('/', async (request, reply) => {
        const { name } = request.body;
        const tables = await _getTables();
        const newTable = {
            id: uuidv4(),
            name,
            players: []
        };
        tables.push(newTable);
        await _saveTables(tables);
        reply.code(201);
        return;
    });

    // Update/rename a table
    fastify.put('/:id', async (request, reply) => {
        const { id } = request.params;
        const { name } = request.body;
        const tables = await _getTables();
        const index = tables.findIndex(t => t.id == id);
        let updated = 0;
        if (index != -1) {
            tables[index].name = name;
            updated = 1;
        }
        await _saveTables(tables);
        return { updatedRows: updated };
    });

    // Remove a table
    fastify.delete('/:id', async (request, reply) => {
        const { id } = request.params;
        const tables = await _getTables();
        const updatedList = tables.filter(t => t.id != id);
        await _saveTables(updatedList);
        return { updatedRows: tables.length - updatedList.length };
    });

    // Get players in a table
    fastify.get('/:id/players', async (request, reply) => {
        const { id } = request.params;
        const tables = await _getTables();
        const table = tables.find(t => t.id == id);
        if (table == undefined) {
            reply.code(404);
            return { error: "no table found" };
        }
        return { players: table.players };
    });

    // Add a player to a table
    fastify.post('/:id/players', async (request, reply) => {
        const { id } = request.params;
        const { playerId } = request.body;
        const tables = await _getTables();
        const index = tables.findIndex(t => t.id == id);
        let updated = 0;
        if (index != -1) {
            if (!tables[index].players.includes(playerId)) {
                tables[index].players.push(playerId);
                updated = 1;
            }
        }
        await _saveTables(tables);
        return { updatedRows: updated };
    });

    // Remove a player from a table
    fastify.delete('/:id/players/:playerId', async (request, reply) => {
        const { id, playerId } = request.params;
        const tables = await _getTables();
        const index = tables.findIndex(t => t.id == id);
        let updated = 0;
        if (index != -1) {
            const playerIndex = tables[index].players.indexOf(playerId);
            if (playerIndex !== -1) {
                tables[index].players.splice(playerIndex, 1);
                updated = 1;
            }
        }
        await _saveTables(tables);
        return { updatedRows: updated };
    });

    async function _getTables() {
        try {
            const tables = await fastify.level.db.get(dbKey);
            return JSON.parse(tables);
        } catch (err) {
            console.log(err);
            return [];
        }
    }

    async function _saveTables(tables) {
        await fastify.level.db.put(dbKey, JSON.stringify(tables));
    }
}
