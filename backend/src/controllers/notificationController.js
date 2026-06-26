const pool = require('../db');
const { getNotificationTypeId } = require('../utils/dbUtils');

// @desc    Get all notifications for a user
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { is_read, type, limit = 50, offset = 0 } = req.query;

        let query = `
            SELECT
                n.id,
                nt.type_name AS notification_type,
                n.message,
                n.scheduled_at,
                n.sent_at,
                n.is_read,
                n.related_entity_type,
                n.related_entity_id,
                n.created_at,
                n.updated_at
            FROM notifications n
            JOIN notification_types nt ON n.notification_type_id = nt.id
            WHERE n.user_id = $1
        `;
        const queryParams = [userId];
        let paramIndex = 2;

        if (is_read !== undefined) {
            query += ` AND n.is_read = $${paramIndex++}`;
            queryParams.push(is_read === 'true');
        }
        if (type) {
            query += ` AND nt.type_name = $${paramIndex++}`;
            queryParams.push(type);
        }

        query += ` ORDER BY n.scheduled_at DESC, n.created_at DESC LIMIT $${paramIndex++} OFFSET $${paramIndex++}`;
        queryParams.push(limit, offset);

        const result = await pool.query(query, queryParams);
        res.status(200).json(result.rows);
    } catch (error) {
        console.error('Error fetching notifications:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Get a single notification by ID
// @route   GET /api/notifications/:id
// @access  Private
const getNotificationById = async (req, res) => {
    try {
        const { id: userId } = req.user;
        const { id: notificationId } = req.params;

        const result = await pool.query(
            `SELECT
                n.id,
                nt.type_name AS notification_type,
                n.message,
                n.scheduled_at,
                n.sent_at,
                n.is_read,
                n.related_entity_type,
                n.related_entity_id,
                n.created_at,
                n.updated_at
            FROM notifications n
            JOIN notification_types nt ON n.notification_type_id = nt.id
            WHERE n.id = $1 AND n.user_id = $2`,
            [notificationId, userId]
        );

        if (result.rows.length === 0) {
            return res.status(404).json({ message: 'Notification not found or not authorized' });
        }

        res.status(200).json(result.rows[0]);
    } catch (error) {
        console.error('Error fetching notification by ID:', error);
        res.status(500).json({ message: 'Server error' });
    }
};

// @desc    Create a new notification (primarily for system/scheduled use, but exposed for completeness)
// @route   POST /api/notifications
// @access  Private (Admin/System or specific triggers)
const createNotification = async (req, res) => {
    const { notification_type, message, scheduled_at, related_entity_type, related_entity_id } = req.body;
    const { id: userId } = req.user; // User for whom the notification is created

    if (!notification_type || !message || !scheduled_at) {
        return res.status(400).json({ message: 'Please include all required fields: notification_type, message, scheduled_at' });
    }

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const notificationTypeId = await getNotificationTypeId(notification_type);

        const result = await client.query(
            `INSERT INTO notifications (user_id, notification_type_id, message, scheduled_at, related_entity_type, related_entity_id)
            VALUES ($1, $2, $3, $4, $5, $6)
            RETURNING id, message, scheduled_at, created_at`,
            [userId, notificationTypeId, message, scheduled_at, related_entity_type, related_entity_id]
        );

        await client.query('COMMIT');
        res.status(201).json({
            message: 'Notification created successfully',
            notification: { ...result.rows[0], notification_type }
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error creating notification:', error);
        res.status(400).json({ message: error.message || 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Mark a notification as read
// @route   PUT /api/notifications/:id/read
// @access  Private
const markNotificationAsRead = async (req, res) => {
    const { id: userId } = req.user;
    const { id: notificationId } = req.params;
    const { is_read = true } = req.body; // Default to true if not provided

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const result = await client.query(
            `UPDATE notifications
            SET is_read = $1, updated_at = NOW()
            WHERE id = $2 AND user_id = $3
            RETURNING id, is_read, updated_at`,
            [is_read, notificationId, userId]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Notification not found or not authorized' });
        }

        await client.query('COMMIT');
        res.status(200).json({
            message: `Notification marked as ${is_read ? 'read' : 'unread'} successfully`,
            notification: result.rows[0]
        });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error marking notification as read:', error);
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release();
    }
};

// @desc    Delete a notification
// @route   DELETE /api/notifications/:id
// @access  Private
const deleteNotification = async (req, res) => {
    const { id: userId } = req.user;
    const { id: notificationId } = req.params;

    const client = await pool.connect();
    try {
        await client.query('BEGIN');

        const result = await client.query(
            'DELETE FROM notifications WHERE id = $1 AND user_id = $2 RETURNING id',
            [notificationId, userId]
        );

        if (result.rows.length === 0) {
            await client.query('ROLLBACK');
            return res.status(404).json({ message: 'Notification not found or not authorized' });
        }

        await client.query('COMMIT');
        res.status(200).json({ message: 'Notification deleted successfully', id: notificationId });
    } catch (error) {
        await client.query('ROLLBACK');
        console.error('Error deleting notification:', error);
        res.status(500).json({ message: 'Server error' });
    } finally {
        client.release();
    }
};

module.exports = {
    getNotifications,
    getNotificationById,
    createNotification,
    markNotificationAsRead,
    deleteNotification,
};
