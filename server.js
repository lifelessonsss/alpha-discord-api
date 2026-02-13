import express from "express";
import { Client, GatewayIntentBits } from "discord.js";
import dotenv from "dotenv";

dotenv.config();

const app = express();
const PORT = 3000;

app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.sendStatus(204);
  next();
});

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildPresences,
    GatewayIntentBits.GuildVoiceStates,
  ],
});

client.once("ready", () => {
  console.log(`Bot logged in as ${client.user.tag}`);
});

// --- Added: hold last known good stats so values don't "blink" to 0 ---
let lastStats = {
  serverName: "Alpha Gaming",
  totalMembers: 0,
  onlineMembers: 0,
  voiceMembers: 0,
  ts: 0,
};

app.get("/stats", async (req, res) => {
  try {
    const guildId = process.env.GUILD_ID;
    if (!guildId)
      return res.status(500).json({ error: "Missing GUILD_ID in .env" });

    const guild =
      client.guilds.cache.get(guildId) ?? (await client.guilds.fetch(guildId));

    // DO NOT call guild.members.fetch() (that causes opcode 8 rate limits)

    // Total member count is stable
    const totalMembers = guild.memberCount ?? lastStats.totalMembers ?? 0;

    // These caches can temporarily be empty after reconnects; don't let UI drop to 0
    const onlineCache = guild.presences?.cache?.size ?? 0;
    const voiceCache = guild.voiceStates?.cache?.size ?? 0;

    const onlineMembers =
      onlineCache > 0 || lastStats.onlineMembers === 0
        ? onlineCache
        : lastStats.onlineMembers;

    const voiceMembers =
      voiceCache > 0 || lastStats.voiceMembers === 0
        ? voiceCache
        : lastStats.voiceMembers;

    lastStats = {
      serverName: guild.name,
      totalMembers,
      onlineMembers,
      voiceMembers,
      ts: Date.now(),
    };

    res.json(lastStats);
  } catch (err) {
    console.error("STATS ERROR:", err);
    // Serve last known good stats instead of 500/zeros
    res.json(lastStats);
  }
});

client.login(process.env.BOT_TOKEN);

app.listen(PORT, () => {
  console.log(`API running on http://localhost:${PORT}`);
});
