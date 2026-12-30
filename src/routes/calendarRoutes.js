const express = require("express");
const router = express.Router();
const { verifyToken, isAdmin } = require("../middleware/authMiddleware");
const calendarController = require("../controllers/calendarController");

router.get("/settings", verifyToken, calendarController.getSettings);
router.put("/settings", verifyToken, isAdmin, calendarController.updateSettings);
router.get("/events", verifyToken, calendarController.getCalendarData);
router.post("/events", verifyToken, calendarController.createEvent);
router.delete("/events/:id", verifyToken, calendarController.deleteEvent);

module.exports = router;
