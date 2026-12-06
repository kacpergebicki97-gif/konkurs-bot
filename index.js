const {
  Client,
  Events,
  GatewayIntentBits,
  ButtonBuilder,
  ButtonStyle,
  ActionRowBuilder,
  EmbedBuilder,
  SlashCommandBuilder,
  MessageFlags,
} = require("discord.js");

// ===== USTAWIENIA (tu możesz zmienić tekst) =====
const MAX_MIEJSC = 15;
const TYTUL = "🎄 Świąteczny konkurs!";
const OPIS =
  "Zbliżają się święta, więc z tej okazji można wygrać **skrzynkę z skórką do broni**. " +
  "Zwycięzca sam wybiera, jaką skórkę chce. Proszę się zapisać, miejsc jest maksymalnie 15.";
const NAGRODA = "Skrzynka z skórką do broni";
// Sobota 19.12.2026, 15:00 czasu polskiego (Discord pokaże to w czasie lokalnym każdej osoby)
const DATA_WYDARZENIA = 1797688800;
// ================================================

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

let konkurs = null; // { wiadomosc, zapisani: Map(id -> nazwa), otwarte }

function zbudujPost() {
  const lista = [...konkurs.zapisani.values()];
  const pelny = lista.length >= MAX_MIEJSC;
  const zamkniety = !konkurs.otwarte;

  const embed = new EmbedBuilder()
    .setTitle(TYTUL)
    .setColor(0xc0392b)
    .setDescription(`${OPIS}\n\n🎁 **Nagroda:** ${NAGRODA}\n📅 **Kiedy:** <t:${DATA_WYDARZENIA}:F>`)
    .addFields({
      name: `👥 Zapisani (${lista.length}/${MAX_MIEJSC})`,
      value: lista.length
        ? lista.map((imie, i) => `${i + 1}. ${imie}`).join("\n")
        : "Nikt jeszcze się nie zapisał.",
    });

  const przycisk = new ButtonBuilder()
    .setCustomId("zapisz_sie")
    .setLabel(zamkniety ? "Zapisy zamknięte" : pelny ? "Brak miejsc" : "Zapisz się")
    .setStyle(zamkniety || pelny ? ButtonStyle.Secondary : ButtonStyle.Success)
    .setDisabled(zamkniety || pelny);

  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(przycisk)] };
}

client.once(Events.ClientReady, async (c) => {
  await c.application.commands.set([
    new SlashCommandBuilder()
      .setName("konkurs")
      .setDescription("Opublikuj post zapisów (tylko właściciel)")
      .toJSON(),
    new SlashCommandBuilder()
      .setName("zamknij-konkurs")
      .setDescription("Zamknij zapisy (tylko właściciel)")
      .toJSON(),
  ]);
  console.log(`Bot działa: ${c.user.tag}`);
});

client.on(Events.InteractionCreate, async (i) => {
  try {
    // Komendy: tylko właściciel serwera
    if (i.isChatInputCommand()) {
      if (!i.guild || i.user.id !== i.guild.ownerId) {
        return i.reply({ content: "Tylko właściciel serwera może to zrobić.", flags: MessageFlags.Ephemeral });
      }

      if (i.commandName === "konkurs") {
        if (konkurs?.otwarte) {
          return i.reply({ content: "Zapisy już trwają. Najpierw użyj /zamknij-konkurs.", flags: MessageFlags.Ephemeral });
        }
        konkurs = { wiadomosc: null, zapisani: new Map(), otwarte: true };
        await i.reply({ content: "Post opublikowany.", flags: MessageFlags.Ephemeral });
        konkurs.wiadomosc = await i.channel.send(zbudujPost());
        return;
      }

      if (i.commandName === "zamknij-konkurs") {
        if (!konkurs) {
          return i.reply({ content: "Nie ma aktywnego konkursu.", flags: MessageFlags.Ephemeral });
        }
        konkurs.otwarte = false;
        await konkurs.wiadomosc?.edit(zbudujPost()).catch(() => {});
        konkurs = null;
        return i.reply({ content: "Zapisy zamknięte.", flags: MessageFlags.Ephemeral });
      }
    }

    // Przycisk „Zapisz się”
    if (i.isButton() && i.customId === "zapisz_sie") {
      if (!konkurs?.otwarte) {
        return i.reply({ content: "Zapisy są zamknięte.", flags: MessageFlags.Ephemeral });
      }
      if (konkurs.zapisani.has(i.user.id)) {
        return i.reply({ content: "Jesteś już zapisany/a.", flags: MessageFlags.Ephemeral });
      }
      if (konkurs.zapisani.size >= MAX_MIEJSC) {
        return i.reply({ content: "Brak wolnych miejsc.", flags: MessageFlags.Ephemeral });
      }
      konkurs.zapisani.set(i.user.id, i.user.displayName);
      await i.update(zbudujPost());
    }
  } catch (err) {
    console.error(err);
  }
});

client.login(process.env.DISCORD_TOKEN);
