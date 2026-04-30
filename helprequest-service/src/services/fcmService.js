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

const sendNotification = async (token, title, body, data = {}) => {
    if (!token) return;
    initFirebase();

    try {
        await admin.messaging().send({
            token,
            notification: { title, body },
            data: { type: 'request_update', ...data }
        });
        console.log(`Notification sent to token: ${token.substring(0, 20)}...`);
    } catch (error) {
        console.error('FCM error:', error.message);
    }
};

module.exports = { sendNotification, initFirebase };