const express = require('express');
const jwt = require('jsonwebtoken');
const HelpRequest = require('../models/HelpRequest');
const { sendNotification } = require('../services/fcmService');
const mongoose = require('mongoose');

const router = express.Router();

const protect = (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        return res.status(401).json({ message: 'No token provided' });
    }
    try {
        req.user = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        next();
    } catch {
        res.status(401).json({ message: 'Invalid token' });
    }
};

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

// POST /api/requests — create help request
router.post('/', protect, async (req, res) => {
    try {
        const { description, latitude, longitude } = req.body;

        if (!description || latitude === undefined || longitude === undefined) {
            return res.status(400).json({ message: 'Description, latitude and longitude are required' });
        }

        // Get citizen FCM token
        let citizenFcmToken = '';
        try {
            const db = mongoose.connection.db;
            const user = await db.collection('users').findOne(
                { _id: new mongoose.Types.ObjectId(req.user.id) },
                { projection: { fcm_token: 1 } }
            );
            citizenFcmToken = user?.fcm_token || '';
        } catch (e) {
            console.error('Error fetching citizen token:', e.message);
        }

        const request = await HelpRequest.create({
            citizen_id: req.user.id,
            description,
            latitude,
            longitude,
            status: 'Pending',
            citizen_fcm_token: citizenFcmToken
        });

        res.status(201).json({
            message: 'Help request created successfully',
            request
        });
    } catch (error) {
        console.error('Create request error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/requests/nearby — for volunteers
router.get('/nearby', protect, async (req, res) => {
    try {
        const { lat, lng, radius = 10 } = req.query;

        if (!lat || !lng) {
            return res.status(400).json({ message: 'lat and lng are required' });
        }

        const requests = await HelpRequest.find({ status: 'Pending' })
            .sort({ createdAt: -1 });

        const nearby = requests.filter(req => {
            const dist = getDistanceKm(
                parseFloat(lat), parseFloat(lng),
                req.latitude, req.longitude
            );
            return dist <= parseFloat(radius);
        });

        res.status(200).json({ requests: nearby });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/requests/my — citizen's own requests
router.get('/my', protect, async (req, res) => {
    try {
        const requests = await HelpRequest.find({ citizen_id: req.user.id })
            .sort({ createdAt: -1 });
        res.status(200).json({ requests });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// GET /api/requests/:id
router.get('/:id', protect, async (req, res) => {
    try {
        const request = await HelpRequest.findById(req.params.id);
        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }
        res.status(200).json({ request });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/requests/:id/accept — volunteer accepts
router.patch('/:id/accept', protect, async (req, res) => {
    try {
        const request = await HelpRequest.findById(req.params.id);
        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }
        if (request.status !== 'Pending') {
            return res.status(400).json({ message: 'Request already accepted or resolved' });
        }

        // Get volunteer FCM token
        let volunteerFcmToken = '';
        try {
            const db = mongoose.connection.db;
            const volunteer = await db.collection('users').findOne(
                { _id: new mongoose.Types.ObjectId(req.user.id) },
                { projection: { fcm_token: 1 } }
            );
            volunteerFcmToken = volunteer?.fcm_token || '';
        } catch (e) {
            console.error('Error fetching volunteer token:', e.message);
        }

        request.status = 'Accepted';
        request.volunteer_id = req.user.id;
        request.volunteer_fcm_token = volunteerFcmToken;
        await request.save();

        // Notify citizen
        if (request.citizen_fcm_token) {
            await sendNotification(
                request.citizen_fcm_token,
                '✅ Help is on the way!',
                'A volunteer has accepted your help request.',
                { requestId: request._id.toString(), status: 'Accepted' }
            );
        }

        res.status(200).json({ message: 'Request accepted', success: true });
    } catch (error) {
        console.error('Accept error:', error);
        res.status(500).json({ message: 'Server error' });
    }
});

// PATCH /api/requests/:id/resolve
router.patch('/:id/resolve', protect, async (req, res) => {
    try {
        const request = await HelpRequest.findById(req.params.id);
        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }

        request.status = 'Resolved';
        await request.save();

        // Notify citizen
        if (request.citizen_fcm_token) {
            await sendNotification(
                request.citizen_fcm_token,
                '🎉 Request Resolved!',
                'Your help request has been marked as resolved.',
                { requestId: request._id.toString(), status: 'Resolved' }
            );
        }

        res.status(200).json({ message: 'Request resolved', success: true });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;