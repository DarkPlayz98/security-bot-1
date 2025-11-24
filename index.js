const {
  Client,
  GatewayIntentBits,
  PermissionsBitField,
  Partials,
  EmbedBuilder,
  ActivityType
} = require("discord.js");
const fs = require("fs");

// --- CONFIGURATION ---
const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildPresences
  ],
  partials: [Partials.Message, Partials.Channel, Partials.GuildMember]
});

const prefix = "!";
const OWNER = process.env.OWNER;
const WELCOME_CHANNEL_ID = "1442133413736878152"; 

// --- LEVELING SYSTEM SETUP ---
const levelsFile = "./levels.json";
let levels = {};

if (fs.existsSync(levelsFile)) {
  levels = JSON.parse(fs.readFileSync(levelsFile, "utf8"));
} else {
  fs.writeFileSync(levelsFile, JSON.stringify(levels));
}

function saveLevels() {
  fs.writeFileSync(levelsFile, JSON.stringify(levels, null, 2));
}

// ------------------------------------------------------------
// READY EVENT
// ------------------------------------------------------------
client.on("ready", () => {
  console.log(`${client.user.tag} is online and secure.`);

  const activities = [
    { name: "Security Systems", type: ActivityType.Watching },
    { name: "!help", type: ActivityType.Listening },
    { name: "Leveling Up", type: ActivityType.Competing }
  ];

  let i = 0;
  setInterval(() => {
    if (i >= activities.length) i = 0;
    client.user.setActivity(activities[i]);
    i++;
  }, 10000);
});

// ------------------------------------------------------------
// WELCOME EVENT
// ------------------------------------------------------------
client.on("guildMemberAdd", async (member) => {
  const channel = member.guild.channels.cache.get(WELCOME_CHANNEL_ID);
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setTitle("Welcome to the Server!")
    .setDescription(`Hey ${member}, thanks for joining **${member.guild.name}**!`)
    .setThumbnail(member.user.displayAvatarURL({ dynamic: true }))
    .setColor("Gold")
    .setTimestamp();

  channel.send({ embeds: [embed] });
});

// ------------------------------------------------------------
// MAIN MESSAGE HANDLER
// ------------------------------------------------------------
client.on("messageCreate", async (message) => {
  if (message.author.bot) return;
  if (!message.guild) return;

  // --- XP LOGIC ---
  const userId = message.author.id;
  if (!levels[userId]) levels[userId] = { xp: 0, level: 1 };

  const xpAdd = Math.floor(Math.random() * 11) + 5;
  levels[userId].xp += xpAdd;
  const nextLevelXp = levels[userId].level * 100;

  if (levels[userId].xp >= nextLevelXp) {
    levels[userId].level += 1;
    levels[userId].xp = 0; 
    message.channel.send(`🎉 **Congratulations ${message.author}!** You leveled up to **Level ${levels[userId].level}**!`);
  }
  saveLevels();

  // --- COMMAND HANDLING ---
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const cmd = args.shift().toLowerCase();
  const target = message.mentions.members.first() || message.member;

  // ====================================================
  // 🔒 SUPER SECURE LOCK & UNLOCK
  // ====================================================

  // ---------------- LOCK CHANNEL ---------------- //
  if (cmd === "lock") {
    // 1. Check Permission
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels))
      return message.reply("❌ You do not have permission to manage channels.");

    // 2. Security Check: Prevent errors
    const everyoneRole = message.guild.roles.everyone;
    
    try {
      // 3. Deny 'SendMessages' for @everyone
      await message.channel.permissionOverwrites.edit(everyoneRole, { 
        SendMessages: false 
      });

      // 4. SECURITY FIX: Ensure the BOT can still talk so it doesn't lock itself out
      await message.channel.permissionOverwrites.edit(client.user, {
        SendMessages: true
      });

      // 5. Success Embed
      const lockEmbed = new EmbedBuilder()
        .setTitle("🔒 CHANNEL LOCKED")
        .setDescription(`This channel has been locked by ${message.author}.`)
        .setColor("Red")
        .setFooter({ text: "Only Administrators can speak now." });

      return message.channel.send({ embeds: [lockEmbed] });

    } catch (err) {
      console.error(err);
      return message.reply("⚠️ **Security Error:** I lack the permissions to lock this channel (check my role position).");
    }
  }

  // ---------------- UNLOCK CHANNEL ---------------- //
  if (cmd === "unlock") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageChannels))
      return message.reply("❌ You do not have permission.");

    const everyoneRole = message.guild.roles.everyone;

    try {
      // 1. Reset 'SendMessages' to null (Default/Inherit)
      await message.channel.permissionOverwrites.edit(everyoneRole, { 
        SendMessages: null 
      });

      // 2. Success Embed
      const unlockEmbed = new EmbedBuilder()
        .setTitle("🔓 CHANNEL UNLOCKED")
        .setDescription("The lockdown has been lifted. You may speak now.")
        .setColor("Green");

      return message.channel.send({ embeds: [unlockEmbed] });

    } catch (err) {
      console.error(err);
      return message.reply("⚠️ **Security Error:** Failed to unlock channel.");
    }
  }


  // ================= OTHER COMMANDS =================

  if (cmd === "level" || cmd === "rank") {
    const userLevel = levels[target.id] || { xp: 0, level: 1 };
    const xpNeeded = userLevel.level * 100;
    const embed = new EmbedBuilder()
      .setTitle(`${target.user.username}'s Rank`)
      .setColor("Purple")
      .addFields({ name: "Level", value: `${userLevel.level}`, inline: true }, { name: "XP", value: `${userLevel.xp}/${xpNeeded}`, inline: true });
    return message.reply({ embeds: [embed] });
  }

  if (cmd === "leaderboard" || cmd === "lb") {
    const sorted = Object.keys(levels).sort((a, b) => levels[b].level - levels[a].level).slice(0, 10);
    const lbString = sorted.map((id, index) => `**${index + 1}.** <@${id}> - Lvl ${levels[id].level}`).join("\n");
    const embed = new EmbedBuilder().setTitle("🏆 Leaderboard").setDescription(lbString || "Empty").setColor("Gold");
    return message.reply({ embeds: [embed] });
  }

  if (cmd === "purge" || cmd === "clear") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages)) return message.reply("No permission.");
    const amount = parseInt(args[0]);
    if (isNaN(amount) || amount < 1 || amount > 100) return message.reply("1-100 only.");
    await message.channel.bulkDelete(amount, true).catch(() => {});
  }

  if (cmd === "kick") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return message.reply("No permission.");
    const kTarget = message.mentions.members.first();
    if (!kTarget || !kTarget.kickable) return message.reply("Cannot kick.");
    await kTarget.kick();
    return message.reply(`Kicked ${kTarget.user.tag}`);
  }

  if (cmd === "ban") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return message.reply("No permission.");
    const bTarget = message.mentions.members.first();
    if (!bTarget || !bTarget.bannable) return message.reply("Cannot ban.");
    await bTarget.ban();
    return message.reply(`Banned ${bTarget.user.tag}`);
  }

  if (cmd === "shutdown") {
    if (message.author.id !== OWNER) return message.reply("Only owner.");
    await message.reply("Shutting down...");
    client.destroy();
    process.exit(0);
  }
});

client.login(process.env.TOKEN);
