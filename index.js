require("dotenv").config();
const {
    Client,
    GatewayIntentBits,
    EmbedBuilder,
    ActionRowBuilder,
    StringSelectMenuBuilder,
    ButtonBuilder,
    ButtonStyle,
    PermissionsBitField,
    ChannelType
} = require("discord.js");

const client = new Client({
    intents: [
        GatewayIntentBits.Guilds,
        GatewayIntentBits.GuildMessages,
        GatewayIntentBits.GuildMembers,
        GatewayIntentBits.MessageContent
    ]
});

client.once("ready", () => {
    console.log(`Bot is online as ${client.user.tag}`);
});

// ───────────────────────────────────────────
// פאנל פתיחת טיקט
// ───────────────────────────────────────────
client.on("ready", async () => {
    const channel = await client.channels.fetch(process.env.CHANNEL_ID);
    if (!channel) return;

    const embed = new EmbedBuilder()
        .setTitle("🎫 Steal City — פתיחת טיקט")
        .setDescription("בחר את סוג הטיקט הרצוי:")
        .setColor("#d99a6c")
        .setImage("https://cdn.discordapp.com/attachments/1442937447733395596/1446267231708123166/QVCVIqM.png?ex=69335cd2&is=69320b52&hm=fe55c4da0d780a091525ddb420bfbe9e58e4b3f14ea36711925ee473b76d18f9&")
        .setFooter({ text: "Steal City | Crime Server" });

    const menu = new ActionRowBuilder().addComponents(
        new StringSelectMenuBuilder()
            .setCustomId("open_ticket")
            .setPlaceholder("בחר סוג טיקט…")
            .addOptions([
                { label: "תלונה על שחקן", description: "דיווח על שחקן אחר", value: "player_report", emoji: "🧑‍⚖️" },
                { label: "תלונה על הרחקה מפשע", description: "ערעור על באן/הרחקה", value: "crime_ban", emoji: "🚫" },
                { label: "שאלה", description: "פתיחת שאלה לצוות", value: "question", emoji: "❓" }
            ])
    );

    await channel.send({ embeds: [embed], components: [menu] });
});

// ───────────────────────────────────────────
// יצירת טיקט
// ───────────────────────────────────────────
client.on("interactionCreate", async interaction => {
    if (interaction.isStringSelectMenu() && interaction.customId === "open_ticket") {

        const category = interaction.guild.channels.cache.get(process.env.CATEGORY_ID);
        if (!category) return interaction.reply({ content: "Category not found!", ephemeral: true });

        const type = interaction.values[0];
        let ticketName, ticketTitle;

        if (type === "player_report") {
            ticketName = `report-${interaction.user.username}`;
            ticketTitle = "🧑‍⚖️ תלונה על שחקן";
        }
        if (type === "crime_ban") {
            ticketName = `crimeban-${interaction.user.username}`;
            ticketTitle = "🚫 תלונה על הרחקה מפשע";
        }
        if (type === "question") {
            ticketName = `question-${interaction.user.username}`;
            ticketTitle = "❓ שאלה";
        }

        const ticket = await interaction.guild.channels.create({
            name: ticketName,
            type: ChannelType.GuildText,
            parent: category.id,
            permissionOverwrites: [
                {
                    id: interaction.guild.id,
                    deny: [PermissionsBitField.Flags.ViewChannel]
                },
                {
                    id: interaction.user.id,
                    allow: [
                        PermissionsBitField.Flags.ViewChannel,
                        PermissionsBitField.Flags.SendMessages,
                        PermissionsBitField.Flags.ReadMessageHistory
                    ]
                }
            ]
        });

        // לוג פתיחה
        const logs = await client.channels.fetch(process.env.LOGS_CHANNEL_ID);
        if (logs) {
            logs.send(`📂 טיקט **${ticket.name}** נפתח על ידי <@${interaction.user.id}>`);
        }

        const ticketEmbed = new EmbedBuilder()
            .setTitle(ticketTitle)
            .setDescription("פרט כאן את הבעיה / השאלה שלך ונציג צוות יטפל בכך ✦")
            .setColor("#d99a6c");

        const buttons = new ActionRowBuilder().addComponents(
            new ButtonBuilder()
                .setCustomId("add_member")
                .setLabel("➕ הוסף חבר לטיקט")
                .setStyle(ButtonStyle.Primary),
            new ButtonBuilder()
                .setCustomId("close_ticket")
                .setLabel("🔒 סגור טיקט")
                .setStyle(ButtonStyle.Danger)
        );

        await ticket.send({
            content: `<@${interaction.user.id}>`,
            embeds: [ticketEmbed],
            components: [buttons]
        });

        return interaction.reply({ content: `הטיקט שלך נפתח: <#${ticket.id}>`, ephemeral: true });
    }

    // ───────────────────────────────────────────
    // הוספת חבר לטיקט
    // ───────────────────────────────────────────
    if (interaction.isButton() && interaction.customId === "add_member") {
        await interaction.reply({
            content: "תגיד כאן משתמש שברצונך להוסיף לטיקט:",
            ephemeral: true
        });

        const filter = m => m.author.id === interaction.user.id;
        const msg = await interaction.channel.awaitMessages({ filter, max: 1, time: 15000 });

        if (!msg.size) return interaction.followUp({ content: "לא נבחר משתמש.", ephemeral: true });

        const user = msg.first().mentions.users.first();
        if (!user) return interaction.followUp({ content: "לא זוהה משתמש.", ephemeral: true });

        await interaction.channel.permissionOverwrites.edit(user.id, {
            ViewChannel: true,
            SendMessages: true,
            ReadMessageHistory: true
        });

        // לוג הוספה
        const logs = await client.channels.fetch(process.env.LOGS_CHANNEL_ID);
        if (logs) logs.send(`➕ המשתמש <@${user.id}> הוסף לטיקט <#${interaction.channel.id}> על ידי <@${interaction.user.id}>`);

        return interaction.followUp({ content: `המשתמש <@${user.id}> נוסף לטיקט.`, ephemeral: true });
    }

    // ───────────────────────────────────────────
    // סגירת טיקט
    // ───────────────────────────────────────────
    if (interaction.isButton() && interaction.customId === "close_ticket") {

        await interaction.reply({
            content: "🔒 הטיקט ננעל ויימחק תוך 5 שניות...",
            ephemeral: true
        });

        // לוג סגירה
        const logs = await client.channels.fetch(process.env.LOGS_CHANNEL_ID);
        if (logs) logs.send(`🔒 טיקט <#${interaction.channel.id}> נסגר על ידי <@${interaction.user.id}>`);

        setTimeout(() => {
            interaction.channel.delete().catch(() => {});
        }, 5000);
    }
});

client.login(process.env.TOKEN);