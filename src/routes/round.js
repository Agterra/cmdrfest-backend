import { v4 as uuidv4 } from 'uuid';

export default async function roundRoutes(fastify, options) {
    const dbKey1 = 'round1';
    const dbKey2 = 'round2';

    // Get round data
    fastify.get('/:roundNumber/games/:gameId', async (request, reply) => {
        const { roundNumber, gameId } = request.params;

        if (roundNumber !== '1' && roundNumber !== '2') {
            reply.code(400);
            return { error: 'Round number must be 1 or 2' };
        }

        const dbKey = roundNumber === '1' ? dbKey1 : dbKey2;
        const round = await _getRound(dbKey);

        if (!round || round.gameId !== gameId) {
            reply.code(404);
            return { error: 'Round not found for this game' };
        }

        return round;
    });

    // Get all players with their table assignments for a round
    fastify.get('/:roundNumber/games/:gameId/players', async (request, reply) => {
        const { roundNumber, gameId } = request.params;

        if (roundNumber !== '1' && roundNumber !== '2') {
            reply.code(400);
            return { error: 'Round number must be 1 or 2' };
        }

        const dbKey = roundNumber === '1' ? dbKey1 : dbKey2;
        const round = await _getRound(dbKey);

        if (!round || round.gameId !== gameId) {
            reply.code(404);
            return { error: 'Round not found for this game' };
        }

        // Get all players from database
        const allPlayers = await _getPlayers();

        // Build player assignments grouped by table
        const tableAssignments = [];

        for (const table of round.tables) {
            const tablePlayers = [];

            for (const playerId of table.players) {
                const player = allPlayers.find(p => p.id === playerId);
                if (player) {
                    tablePlayers.push({
                        playerId: player.id,
                        playerName: player.name
                    });
                }
            }

            tableAssignments.push({
                tableId: table.id,
                tableName: table.name,
                players: tablePlayers
            });
        }

        return {
            round: roundNumber,
            gameId: gameId,
            tables: tableAssignments
        };
    });

    // Shuffle and distribute players across tables for a round
    fastify.post('/:roundNumber/games/:gameId/shuffle', async (request, reply) => {
        const { roundNumber, gameId } = request.params;

        if (roundNumber !== '1' && roundNumber !== '2') {
            reply.code(400);
            return { error: 'Round number must be 1 or 2' };
        }

        // Get all players
        const players = await _getPlayers();
        if (players.length < 2) {
            reply.code(400);
            return { error: 'Need at least 2 players' };
        }

        // Shuffle players
        const shuffledPlayers = _shuffleArray([...players]);

        // Calculate optimal table distribution
        const tables = _distributePlayers(shuffledPlayers);

        // Get existing game
        const games = await _getGames();
        const gameIndex = games.findIndex(g => g.id === gameId);
        if (gameIndex === -1) {
            reply.code(404);
            return { error: 'Game not found' };
        }

        // Create tables and save them
        const tableIds = [];
        const allTables = await _getTables();

        for (let i = 0; i < tables.length; i++) {
            const newTable = {
                id: uuidv4(),
                name: `Round ${roundNumber} - Table ${i + 1}`,
                players: tables[i].map(p => p.id)
            };
            allTables.push(newTable);
            tableIds.push(newTable.id);
        }

        await _saveTables(allTables);

        // Update game with new table IDs
        games[gameIndex].tables = tableIds;
        await _saveGames(games);

        const round = {
            round: roundNumber,
            gameId: gameId,
            tablesCreated: tables.length,
            tables: allTables.filter(t => tableIds.includes(t.id))
        };

        const dbKey = roundNumber === '1' ? dbKey1 : dbKey2;
        await _saveRound(dbKey, round);

        return round;
    });

    // Helper: Shuffle array using Fisher-Yates algorithm
    function _shuffleArray(array) {
        for (let i = array.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [array[i], array[j]] = [array[j], array[i]];
        }
        return array;
    }

    // Helper: Distribute players optimally across tables
    // Priority: Prefer tables of 3, then 4, avoid tables of 2 when possible
    function _distributePlayers(players) {
        const totalPlayers = players.length;
        const maxPerTable = 4;
        const minPerTable = 2;

        // Special cases
        if (totalPlayers < minPerTable) {
            return [];
        }

        let numTables;

        // Try to maximize tables of 3
        if (totalPlayers % 3 === 0) {
            // Perfect division by 3: e.g., 6→2×3, 9→3×3, 12→4×3
            numTables = totalPlayers / 3;
        } else if (totalPlayers % 3 === 1) {
            // Remainder of 1: make one table of 4
            // e.g., 7→1×3,1×4, 10→2×3,1×4, 13→3×3,1×4
            if (totalPlayers >= 4) {
                numTables = Math.floor(totalPlayers / 3);
            } else {
                numTables = 1;
            }
        } else if (totalPlayers % 3 === 2) {
            // Remainder of 2: make one table of 2 or two tables with extra players
            // e.g., 8→2×4, 11→2×3,1×4+1, 14→4×3,1×2
            if (totalPlayers === 2) {
                numTables = 1; // Single table of 2
            } else if (totalPlayers === 5) {
                numTables = 2; // 1×3, 1×2
            } else if (totalPlayers === 8) {
                numTables = 2; // 2×4 (better than 2×3,1×2)
            } else if (totalPlayers >= 11) {
                // For larger numbers, prefer adding extra players to tables of 3
                numTables = Math.ceil(totalPlayers / 3);
            } else {
                numTables = Math.ceil(totalPlayers / 3);
            }
        }

        // Distribute players evenly across tables
        const tables = [];
        const baseSize = Math.floor(totalPlayers / numTables);
        const extraPlayers = totalPlayers % numTables;

        let playerIndex = 0;
        for (let i = 0; i < numTables; i++) {
            const tableSize = baseSize + (i < extraPlayers ? 1 : 0);
            const table = players.slice(playerIndex, playerIndex + tableSize);

            // Only add table if it has valid size
            if (table.length >= minPerTable && table.length <= maxPerTable) {
                tables.push(table);
            }
            playerIndex += tableSize;
        }

        return tables;
    }

    // Database helpers
    async function _getPlayers() {
        try {
            const players = await fastify.level.db.get('players');
            return JSON.parse(players);
        } catch (err) {
            console.log(err);
            return [];
        }
    }

    async function _getGames() {
        try {
            const games = await fastify.level.db.get('games');
            return JSON.parse(games);
        } catch (err) {
            console.log(err);
            return [];
        }
    }

    async function _saveGames(games) {
        await fastify.level.db.put('games', JSON.stringify(games));
    }

    async function _getRound(key) {
        try {
            const round = await fastify.level.db.get(key);
            return JSON.parse(round);
        } catch (err) {
            console.log(err);
            return null;
        }
    }

    async function _saveRound(roundNumber, round) {
        await fastify.level.db.put(roundNumber, JSON.stringify(round));
    }

    async function _getTables() {
        try {
            const tables = await fastify.level.db.get('tables');
            return JSON.parse(tables);
        } catch (err) {
            console.log(err);
            return [];
        }
    }

    async function _saveTables(tables) {
        await fastify.level.db.put('tables', JSON.stringify(tables));
    }
}
