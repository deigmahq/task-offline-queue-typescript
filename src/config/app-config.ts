// Settings the sync layer reads when the app starts.

// Queue
/** The most actions the queue holds; past it the person is asked to reconnect before editing more. */
export const QUEUE_LIMIT = 500;
/** Where the queue is kept between launches. */
export const QUEUE_STORAGE_KEY = "sync.queue.v1";

// Badge
/** The badge on the app icon shows this number and above as "99+". */
export const BADGE_CAP = 99;

// Sync service
export const SYNC_API_URL = "https://sync.notes-app.example/v1";
export const SYNC_API_KEY = "snk_6e0e6af98f4";
