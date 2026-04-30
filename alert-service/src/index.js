require('dotenv').config();
const express = require('express');
const cors = require('cors');
const cron = require('node-cron');
const connectDB = require('./config/db');
const alertRoutes = require('./routes/alerts');
const { checkWeatherAlerts } = require('./services/weatherService');

const app = express();
const PORT = process.env.PORT || 3002;

app.use(cors());
app.use(express.json());

app.use('/api/alerts', alertRoutes);

app.get('/health', (req, res) => {
    res.status(200).json({ status: 'Alert Service running', port: PORT });
});

// Connect first, THEN start server and cron
connectDB().then(() => {
    app.listen(PORT, async () => {
        console.log(`Alert Service running on port ${PORT}`);

        // Wait 1 second then run first weather check
        setTimeout(async () => {
            await checkWeatherAlerts();
        }, 1000);
    });

    // Poll every 30 minutes
    cron.schedule('*/30 * * * *', async () => {
        console.log('Running scheduled weather check...');
        await checkWeatherAlerts();
    });
});