export const ownedNotifications = (rows, userId) => userId && Array.isArray(rows)
  ? rows.filter((row) => row && row.user_id === userId) : [];
