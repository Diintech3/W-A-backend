const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/auth.middleware');
const clientScope = require('../middleware/clientScope.middleware');
const message = require('../controllers/message.controller');
const { mediaUpload } = require('../middleware/upload.middleware');

router.get('/', protect, clientScope, message.listMessages);
router.post('/media', protect, clientScope, mediaUpload.single('file'), message.sendMediaMessage);

module.exports = router;
