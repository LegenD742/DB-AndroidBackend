const express = require('express');
const jwt = require('jsonwebtoken');
const Alert = require('../models/Alert');

const router = express.Router();

const protect = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'No token provided' });
    }
    try {
        const token = authHeader.split(' ')[1];
        req.user = jwt.verify(token, process.env.JWT_SECRET);
        next();
    } catch {
        res.status(401).json({ message: 'Invalid token' });
    }
};

// GET /api/alerts — get all recent alerts
router.get('/', protect, async (req, res) => {
    try {
        const alerts = await Alert.find()
            .sort({ timestamp: -1 })
            .limit(20);
        res.status(200).json({ alerts });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/alerts/nearby
router.get('/nearby', protect, async (req, res) => {
    try {
        const { lat, lng, radius = 10 } = req.query;
        const alerts = await Alert.find().sort({ timestamp: -1 }).limit(50);

        // Simple distance filter
        const nearby = alerts.filter(alert => {
            if (!alert.latitude || !alert.longitude) return true;
            const dist = getDistanceKm(
                parseFloat(lat), parseFloat(lng),
                alert.latitude, alert.longitude
            );
            return dist <= parseFloat(radius);
        });

        res.status(200).json({ alerts: nearby });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// POST /api/alerts — manually create alert (admin use)
router.post('/', protect, async (req, res) => {
    try {
        const { type, severity, location, description, latitude, longitude } = req.body;
        const alert = await Alert.create({
            type, severity, location, description, latitude, longitude
        });
        res.status(201).json({ alert, message: 'Alert created' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

const getDistanceKm = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
};

module.exports = router;