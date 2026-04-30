const mongoose = require('mongoose');

const helpRequestSchema = new mongoose.Schema({
    citizen_id: {
        type: String,
        required: true
    },
    description: {
        type: String,
        required: [true, 'Description is required'],
        trim: true
    },
    latitude: {
        type: Number,
        required: true
    },
    longitude: {
        type: Number,
        required: true
    },
    status: {
        type: String,
        enum: ['Pending', 'Accepted', 'Resolved'],
        default: 'Pending'
    },
    volunteer_id: {
        type: String,
        default: ''
    },
    citizen_fcm_token: {
        type: String,
        default: ''
    },
    volunteer_fcm_token: {
        type: String,
        default: ''
    }
}, { timestamps: true });

module.exports = mongoose.model('HelpRequest', helpRequestSchema);