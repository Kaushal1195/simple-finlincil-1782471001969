const express = require('express');
const router = express.Router();
const { protect } = require('../middleware/authMiddleware');
const {
    getNotifications,
    getNotificationById,
    createNotification,
    markNotificationAsRead,
    deleteNotification,
} = require('../controllers/notificationController');

router.route('/')
    .get(protect, getNotifications)
    .post(protect, createNotification); // Consider restricting this to system-only or specific roles

router.route('/:id')
    .get(protect, getNotificationById)
    .delete(protect, deleteNotification);

router.put('/:id/read', protect, markNotificationAsRead);

module.exports = router;
