require('dotenv').config();
const express = require('express');
const cors = require('cors');
const connectDB = require('./config/db');
const helpRequestRoutes = require('./routes/helpRequests');

const app = express();
const PORT = process.env.PORT || 3003;

connectDB();

app.use(cors());
app.use(express.json());

app.use('/api/requests', helpRequestRoutes);

app.get('/health', (req, res) => {
    res.status(200).json({ status: 'HelpRequest Service running', port: PORT });
});

app.listen(PORT, () => {
    console.log(`HelpRequest Service running on port ${PORT}`);
});