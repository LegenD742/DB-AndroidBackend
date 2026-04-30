const admin = require('firebase-admin');

let initialized = false;

const initFirebase = () => {
    if (initialized) return;
    try {
        admin.initializeApp({
            credential: admin.credential.cert({
                projectId: process.env.FIREBASE_PROJECT_ID,
                clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
                privateKey: process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n')
            })
        });
        initialized = true;
        console.log('Firebase Admin initialized');
    } catch (error) {
        console.error('Firebase init error:', error.message);
    }
};

const sendAlertToAll = async (tokens, alert) => {
    if (!tokens || tokens.length === 0) return;
    initFirebase();

    const validTokens = tokens.filter(t => t && t.length > 0);
    if (validTokens.length === 0) return;

    const message = {
        notification: {
            title: `⚠️ Disaster Alert: ${alert.type}`,
            body: `${alert.severity.toUpperCase()} severity in ${alert.location}`
        },
        data: {
            type: 'disaster_alert',
            alertId: alert._id?.toString() || '',
            severity: alert.severity,
            location: alert.location
        },
        tokens: validTokens
    };

    try {
        const response = await admin.messaging().sendEachForMulticast(message);
        console.log(`FCM sent: ${response.successCount} success, ${response.failureCount} failed`);
    } catch (error) {
        console.error('FCM send error:', error.message);
    }
};

module.exports = { sendAlertToAll, initFirebase };