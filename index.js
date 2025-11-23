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
const WELCOME_CHANNEL_ID = "1442133413736878152"; // Updated ID

// --- LEVELING SYSTEM SETUP ---
const levelsFile = "./levels.json";
let levels = {};

// Load levels if file exists, otherwise create it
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
  console.log(`${client.user.tag} is online and ready to level up!`);

  const activities = [
    { name: "over the server", type: ActivityType.Watching },
    { name: "!level to check XP", type: ActivityType.Playing },
    { name: "Members Chatting", type: ActivityType.Listening }
  ];

  let i = 0;
  setInterval(() => {
    if (i >= activities.length) i = 0;
    client.user.setActivity(activities[i]);
    i++;
  }, 10000);
});

// ------------------------------------------------------------
// WELCOME / GOODBYE
// ------------------------------------------------------------
client.on("guildMemberAdd", async (member) => {
  const channel = member.guild.channels.cache.get(WELCOME_CHANNEL_ID);
  if (!channel) return;

  const embed = new EmbedBuilder()
    .setTitle("Welcome to the Server!")
    .setDescription(`Hey ${member}, thanks for joining **${member.guild.name}**!`)
    .addFields({ name: "Account Age", value: member.user.createdAt.toDateString() })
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

  // --- XP LOGIC (Runs on every message) ---
  const userId = message.author.id;
  
  if (!levels[userId]) {
    levels[userId] = { xp: 0, level: 1 };
  }

  // Give random XP between 5 and 15
  const xpAdd = Math.floor(Math.random() * 11) + 5;
  levels[userId].xp += xpAdd;

  // Calculate XP needed for next level (Level * 100)
  const nextLevelXp = levels[userId].level * 100;

  if (levels[userId].xp >= nextLevelXp) {
    levels[userId].level += 1;
    levels[userId].xp = 0; // Reset XP for next level (Simple system)
    message.channel.send(`🎉 **Congratulations ${message.author}!** You leveled up to **Level ${levels[userId].level}**!`);
  }
  
  saveLevels(); // Save to file

  // --- COMMAND HANDLING ---
  if (!message.content.startsWith(prefix)) return;

  const args = message.content.slice(prefix.length).trim().split(/ +/);
  const cmd = args.shift().toLowerCase();
  const target = message.mentions.members.first() || message.member;

  // ================= NEW COMMANDS =================

  // 1. LEVEL COMMAND
  if (cmd === "level" || cmd === "rank") {
    const userLevel = levels[target.id] || { xp: 0, level: 1 };
    const xpNeeded = userLevel.level * 100;

    const embed = new EmbedBuilder()
      .setTitle(`${target.user.username}'s Rank`)
      .setColor("Purple")
      .setThumbnail(target.user.displayAvatarURL())
      .addFields(
        { name: "Level", value: `${userLevel.level}`, inline: true },
        { name: "XP", value: `${userLevel.xp} / ${xpNeeded}`, inline: true }
      );

    return message.reply({ embeds: [embed] });
  }

  // 2. LEADERBOARD COMMAND
  if (cmd === "leaderboard" || cmd === "lb") {
    // Sort users by Level first, then XP
    const sorted = Object.keys(levels)
      .sort((a, b) => {
        if (levels[b].level === levels[a].level) {
          return levels[b].xp - levels[a].xp;
        }
        return levels[b].level - levels[a].level;
      })
      .slice(0, 10); // Get top 10

    const lbString = sorted.map((id, index) => {
      const user = client.users.cache.get(id);
      const tag = user ? user.tag : "Unknown User";
      return `**${index + 1}.** ${tag} - Lvl ${levels[id].level} (${levels[id].xp} XP)`;
    }).join("\n");

    const embed = new EmbedBuilder()
      .setTitle("🏆 Server Leaderboard")
      .setDescription(lbString || "No data yet!")
      .setColor("Gold");

    return message.reply({ embeds: [embed] });
  }

  // 3. COINFLIP COMMAND
  if (cmd === "coinflip" || cmd === "flip") {
    const result = Math.random() < 0.5 ? "Heads" : "Tails";
    const embed = new EmbedBuilder()
      .setTitle("🪙 Coin Flip")
      .setDescription(`The coin landed on... **${result}**!`)
      .setColor(result === "Heads" ? "Red" : "Blue");
    
    return message.reply({ embeds: [embed] });
  }

  // 4. 8BALL COMMAND
  if (cmd === "8ball") {
    if (!args.length) return message.reply("You need to ask a question!");
    
    const responses = [
      "It is certain.", "Without a doubt.", "You may rely on it.", 
      "Ask again later.", "Cannot predict now.", 
      "Don't count on it.", "My sources say no.", "Very doubtful."
    ];
    const answer = responses[Math.floor(Math.random() * responses.length)];
    
    return message.reply(`🎱 **Question:** ${args.join(" ")}\n**Answer:** ${answer}`);
  }

  // 5. SERVER INFO COMMAND
  if (cmd === "serverinfo") {
    const { guild } = message;
    const embed = new EmbedBuilder()
      .setTitle(guild.name)
      .setThumbnail(guild.iconURL({ dynamic: true }))
      .setColor("Blue")
      .addFields(
        { name: "Owner", value: `<@${guild.ownerId}>`, inline: true },
        { name: "Members", value: `${guild.memberCount}`, inline: true },
        { name: "Created At", value: guild.createdAt.toDateString(), inline: false },
        { name: "Roles", value: `${guild.roles.cache.size}`, inline: true },
        { name: "Channels", value: `${guild.channels.cache.size}`, inline: true }
      )
      .setFooter({ text: `ID: ${guild.id}` });

    return message.reply({ embeds: [embed] });
  }

  // ================= EXISTING COMMANDS =================

  // USER INFO
  if (cmd === "userinfo") {
    const joinDate = target.joinedAt.toDateString();
    const embed = new EmbedBuilder()
      .setAuthor({ name: target.user.tag, iconURL: target.user.displayAvatarURL() })
      .setThumbnail(target.user.displayAvatarURL({ dynamic: true }))
      .setColor("Blue")
      .addFields(
        { name: "ID", value: target.id, inline: true },
        { name: "Joined", value: joinDate, inline: true },
        { name: "Roles", value: target.roles.cache.map(r => r).join(" ").replace("@everyone", "") || "None" }
      );
    return message.reply({ embeds: [embed] });
  }

  // AVATAR
  if (cmd === "avatar" || cmd === "av") {
    const embed = new EmbedBuilder()
      .setTitle(`${target.user.username}'s Avatar`)
      .setImage(target.user.displayAvatarURL({ size: 512, dynamic: true }))
      .setColor("Random");
    return message.reply({ embeds: [embed] });
  }

  // PURGE
  if (cmd === "purge" || cmd === "clear") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ManageMessages))
      return message.reply("No permission.");
    const amount = parseInt(args[0]);
    if (isNaN(amount) || amount < 1 || amount > 100) return message.reply("1-100 only.");
    
    try {
      await message.channel.bulkDelete(amount, true);
      const msg = await message.channel.send(`Deleted ${amount} messages.`);
      setTimeout(() => msg.delete().catch(() => {}), 3000);
    } catch (err) { return message.reply("Cannot delete old messages."); }
  }

  // KICK
  if (cmd === "kick") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.KickMembers)) return message.reply("No permission.");
    const kTarget = message.mentions.members.first();
    if (!kTarget || !kTarget.kickable) return message.reply("Cannot kick this user.");
    await kTarget.kick();
    return message.reply(`Kicked ${kTarget.user.tag}`);
  }

  // BAN
  if (cmd === "ban") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.BanMembers)) return message.reply("No permission.");
    const bTarget = message.mentions.members.first();
    if (!bTarget || !bTarget.bannable) return message.reply("Cannot ban this user.");
    await bTarget.ban();
    return message.reply(`Banned ${bTarget.user.tag}`);
  }

  // MUTE/UNMUTE
  if (cmd === "mute") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return message.reply("No permission.");
    const mTarget = message.mentions.members.first();
    if (!mTarget || !mTarget.moderatable) return message.reply("Cannot mute.");
    await mTarget.timeout(10 * 60 * 1000);
    return message.reply(`Muted ${mTarget.user.tag}.`);
  }
  
  if (cmd === "unmute") {
    if (!message.member.permissions.has(PermissionsBitField.Flags.ModerateMembers)) return message.reply("No permission.");
    const uTarget = message.mentions.members.first();
    if (!uTarget) return message.reply("Mention user.");
    await uTarget.timeout(null);
    return message.reply(`Unmuted ${uTarget.user.tag}.`);
  }

  // SHUTDOWN
  if (cmd === "shutdown") {
    if (message.author.id !== OWNER) return message.reply("Only owner.");
    await message.reply("Bye!");
    client.destroy();
    process.exit(0);
  }
});

client.login(process.env.TOKEN);
