const axios = require('axios');
const Alert = require('../models/Alert');
const { sendAlertToAll } = require('./fcmService');
const mongoose = require('mongoose');

// Cities to monitor — add more as needed
const MONITORED_CITIES = [
    { name: 'Delhi', lat: 28.6139, lon: 77.2090 },
    { name: 'Mumbai', lat: 19.0760, lon: 72.8777 },
    { name: 'Bangalore', lat: 12.9716, lon: 77.5946 },
    { name: 'Chennai', lat: 13.0827, lon: 80.2707 },
    { name: 'Kolkata', lat: 22.5726, lon: 88.3639 }
];

const SEVERE_WEATHER_IDS = [
    200, 201, 202, 210, 211, 212, 221, 230, 231, 232, // Thunderstorm
    504, 511,                                           // Extreme rain
    600, 601, 602, 611, 612, 613, 615, 616, 620, 621, 622, // Snow
    701, 711, 721, 731, 741, 751, 761, 762, 771, 781,  // Atmosphere
    900, 901, 902, 903, 904, 905, 906                   // Extreme
];

const getSeverity = (weatherId) => {
    if ([202, 212, 221, 232, 504, 781, 900, 901, 902].includes(weatherId)) return 'extreme';
    if ([200, 201, 210, 211, 230, 231, 511, 771].includes(weatherId)) return 'high';
    return 'moderate';
};

const checkWeatherAlerts = async () => {
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
        console.error('OpenWeatherMap API key missing');
        return;
    }

    // Get all FCM tokens from User collection
    // We access the auth DB for tokens
    let tokens = [];
    try {
        const db = mongoose.connection.db;
        const users = await db.collection('users').find(
            { fcm_token: { $ne: '' } },
            { projection: { fcm_token: 1 } }
        ).toArray();
        tokens = users.map(u => u.fcm_token).filter(Boolean);
    } catch (err) {
        console.error('Error fetching FCM tokens:', err.message);
    }

    for (const city of MONITORED_CITIES) {
        try {
            const url = `https://api.openweathermap.org/data/2.5/weather?lat=${city.lat}&lon=${city.lon}&appid=${apiKey}&units=metric`;
            const response = await axios.get(url);
            const weather = response.data;
            const weatherId = weather.weather[0].id;

            if (SEVERE_WEATHER_IDS.includes(weatherId)) {
                const alertType = weather.weather[0].main;
                const description = weather.weather[0].description;
                const severity = getSeverity(weatherId);

                // Check if similar alert already exists in last 2 hours
                const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
                const existing = await Alert.findOne({
                    location: city.name,
                    type: alertType,
                    timestamp: { $gte: twoHoursAgo }
                });

                if (!existing) {
                    const alert = await Alert.create({
                        type: alertType,
                        severity,
                        location: city.name,
                        description: `${description} in ${city.name}`,
                        latitude: city.lat,
                        longitude: city.lon
                    });

                    console.log(`New alert created: ${alertType} in ${city.name}`);

                    // Send FCM to all users
                    await sendAlertToAll(tokens, alert);
                }
            }
        } catch (error) {
            console.error(`Weather check failed for ${city.name}:`, error.message);
        }
    }
};

module.exports = { checkWeatherAlerts };