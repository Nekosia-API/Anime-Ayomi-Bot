const { EmbedBuilder, MessageFlags } = require('discord.js');
const { NekosiaAPI } = require('nekosia.js');
const sendError = require('../scripts/error.js');

const cooldowns = new Map();
const BASE_COOLDOWN = 1200, MAX_COOLDOWN = 60000;

setInterval(() => {
	const now = Date.now();
	for (const [id, ts] of cooldowns) {
		if (now - ts > MAX_COOLDOWN) cooldowns.delete(id);
	}
}, 60000);

module.exports = async (inter, category) => {
	const now = Date.now();
	const count = inter.options.getInteger('count') || 1;

	// Cooldown
	const cooldown = Math.min(BASE_COOLDOWN * count, MAX_COOLDOWN);
	const userId = inter.user.id;
	const lastUsed = cooldowns.get(userId);
	if (lastUsed && now - lastUsed < cooldown) {
		const remaining = ((cooldown - (now - lastUsed)) / 1000).toFixed(1);
		return inter.reply({ content: `⏰  Please wait another **${remaining}s** before using this command again.`, flags: MessageFlags.Ephemeral });
	}
	cooldowns.set(userId, now);

	// Fetch
	try {
		const data = await NekosiaAPI.fetchCategoryImages(category, { session: 'id', id: userId, count });
		// nekosia.js resolves API errors (4xx and 5xx) as regular objects with `success: false`
		if (!data?.success) {
			console.warn(`FhImgs » No images in the response for category '${category}'; User: ${userId}; Count: ${count}; Data:`, data);
			return await inter.reply({ content: '❌  No images found for this category. Please try again later.', flags: MessageFlags.Ephemeral });
		}

		const compressed = inter.options.getBoolean('compressed') ?? false;
		// A single match is returned without the `images` array, even when more images were requested
		const images = data.images ?? [data];

		const embeds = images.map(({ image, colors, source, attribution }) => {
			const embed = new EmbedBuilder()
				.setImage(image[compressed ? 'compressed' : 'original'].url)
				.setColor(colors.main);
			if (images.length > 1) embed.setFooter({ text: attribution.copyright || source.url, iconURL: 'https://nekosia.cat/favicon.png' });
			return embed;
		});

		await inter.reply({
			content: images.length === 1
				? `https://nekosia.cat/booru/tags/${images[0].category}/${images[0].id}`
				: null,
			embeds,
		});
	} catch (err) {
		sendError(inter, err.stack);
	}
};