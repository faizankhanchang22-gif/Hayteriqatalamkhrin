// api/webhook.js

// --- Configuration ---
// Your specific bot token
const BOT_TOKEN = '7681148351:AAF3QSNvnbWbLM9oUW-lfo0MVhnaEU0gkeo'; 
const API_URL = 'https://socialdownloder.anshapi.workers.dev';
const TELEGRAM_CHANNEL_1 = 'https://t.me/freefirelkies';
const TELEGRAM_CHANNEL_2 = 'https://t.me/owner_of_this_all';
const CREDIT_USER = '@dexter_xxmorgan';

// --- Imports ---
const { Telegraf, Markup } = require('telegraf');
const axios = require('axios');

// --- Bot Initialization ---
// The { webhookReply: true } option is crucial for Vercel/Serverless functions
// as it ensures an immediate response to Telegram.
const bot = new Telegraf(BOT_TOKEN, { webhookReply: true });

// --- Helper Functions ---
function getCreditMessage() {
    const text = 
        `🌟 **Credits:**\n` +
        `Bot Owner/Developer: ${CREDIT_USER}\n` +
        `API Used: \`Social Downloader API\`\n\n` +
        `**Support Channels:**`;

    const keyboard = Markup.inlineKeyboard([
        [Markup.button.url('Channel 1 🎮', TELEGRAM_CHANNEL_1)],
        [Markup.button.url('Channel 2 👑', TELEGRAM_CHANNEL_2)]
    ]);

    return { text, keyboard };
}

// --- Command Handlers ---

bot.start((ctx) => {
    const user = ctx.from;
    const welcomeMessage = 
        `👋 Hello, ${user.first_name}!\n\n` +
        `I am a Video Downloader Bot. Send me a link ` +
        `from supported platforms (like Instagram, YouTube, etc.) ` +
        `and I will try to download the video for you.\n\n` +
        `Use /help to see available commands or /credit for credits.`;
    
    // Use ctx.replyWithMarkdown if you want Markdown formatting in welcome message
    ctx.reply(welcomeMessage);
});

bot.command('credit', (ctx) => {
    const { text, keyboard } = getCreditMessage();
    ctx.replyWithMarkdown(text, keyboard);
});

bot.command('help', (ctx) => {
    const helpText = 
        `📚 **Help & Instructions:**\n\n` +
        `1. **Send a Link:** Just paste the video link/URL (e.g., Instagram Reel, YouTube link) directly into the chat.\n` +
        `2. **Wait:** The bot will process your request and try to fetch the download link.\n` +
        `3. **Receive File:** If successful, you will get the video file back.\n\n` +
        `**Commands:**\n` +
        `/start - Start the bot.\n` +
        `/credit - See the credits and support channels.\n` +
        `/help - Show this help message.`;
    
    ctx.replyWithMarkdown(helpText);
});


// --- Message Handler (The core logic) ---
bot.on('text', async (ctx) => {
    const url = ctx.message.text.trim();
    const chatId = ctx.chat.id;

    if (!url.startsWith('http') || url.startsWith('/')) {
        return;
    }

    // In a serverless environment, sending an initial message immediately 
    // helps acknowledge the update quickly, preventing Telegram from retrying.
    const statusMsg = await ctx.reply('🚀 Processing your link... Please wait.');

    try {
        // 1. Call the API
        const response = await axios.get(API_URL, {
            params: { url: url },
            timeout: 30000 // 30 seconds timeout
        });

        const data = response.data;

        // 2. Check the API response
        if (data && data.status === 'success' && data.url) {
            const videoUrl = data.url;
            const caption = `✅ Video Downloaded!\n\nSource: ${url}\n\n${CREDIT_USER} Zindabad!`;

            // 3. Send the video (using ctx.telegram to send a follow-up message)
            await ctx.telegram.sendVideo(chatId, videoUrl, {
                caption: caption,
                supports_streaming: true,
                timeout: 60000 // Increase timeout for large files
            });

        } else {
            const errorMessage = data.message || 'API returned an error or no video link was found.';
            await ctx.telegram.sendMessage(chatId, // Use ctx.telegram.sendMessage for follow-up reply
                `❌ **Download Failed!**\n\n` +
                `I could not find a downloadable video from that link.\n` +
                `API Message: *${errorMessage}*`,
                { parse_mode: 'Markdown' }
            );
        }

    } catch (error) {
        console.error(`Error processing link ${url}:`, error.message);
        
        let errorMessage = "🛑 An unexpected error occurred. Please try again later.";
        
        if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
            errorMessage = "⏳ Request timed out. The server or the download took too long to respond.";
        }
        
        await ctx.telegram.sendMessage(chatId, errorMessage);

    } finally {
        // Delete the "Processing" message
        await ctx.telegram.deleteMessage(chatId, statusMsg.message_id).catch(e => console.log('Could not delete status message:', e.message));
    }
});


// --- Vercel Serverless Handler ---

// This function is what Vercel executes when the webhook is called.
module.exports = async (req, res) => {
    try {
        // Handle the incoming Telegram webhook request
        await bot.handleUpdate(req.body, res);

        // Explicitly send a 200 OK response if Telegraf hasn't already.
        // This is crucial for webhooks.
        if (!res.headersSent) {
            res.status(200).send('OK');
        }
    } catch (error) {
        console.error('Webhook error:', error);
        // Ensure a response is sent even on error
        res.status(500).send('Internal Server Error');
    }
};
