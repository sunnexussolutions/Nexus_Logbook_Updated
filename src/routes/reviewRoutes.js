const express = require("express");
const router = express.Router();
const { verifyToken } = require("../middleware/authMiddleware");
const reviewController = require("../controllers/reviewController");

router.get("/daily", verifyToken, reviewController.getDailyReviewQueue);
router.patch("/:reportId", verifyToken, reviewController.reviewOne);
router.post("/review-all", verifyToken, reviewController.reviewAll);

module.exports = router;
