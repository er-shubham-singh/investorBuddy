const router = require("express").Router();
const protect = require("../middleware/auth.middleware");
const authorize = require("../middleware/role.middleware");
const courses = require("../controllers/course.controller");

// Public catalog & syllabus download
router.get("/", protect.optionalAuth, courses.listPublic);
router.get("/my/enrollments", protect, courses.listMyEnrollments);

// Admin CRUD
router.get("/admin/all", protect, authorize("admin"), courses.adminList);
router.get("/admin/enrollments", protect, authorize("admin"), courses.adminEnrollments);
router.post("/", protect, authorize("admin"), courses.adminCreate);
router.put("/:id", protect, authorize("admin"), courses.adminUpdate);
router.delete("/:id", protect, authorize("admin"), courses.adminDelete);

// Public detail (safe video stripping for unpurchased lessons) + syllabus PDF download
router.get("/:id/syllabus", courses.downloadSyllabus);
router.get("/:slugOrId", protect.optionalAuth, courses.getBySlugOrId);

// Auth checkout & lesson progress
router.post("/:id/create-order", protect, courses.createOrder);
router.post("/:id/verify-payment", protect, courses.verifyPayment);
router.post("/:id/progress", protect, courses.toggleLessonProgress);

// Udemy-style Learning Workspace: Q&A, Notes, Reviews, Announcements
router.get("/:id/questions", courses.listQuestions);
router.post("/:id/questions", protect, courses.createQuestion);
router.post("/:id/questions/:questionId/replies", protect, courses.replyQuestion);
router.get("/:id/notes", protect, courses.listNotes);
router.post("/:id/notes", protect, courses.createNote);
router.delete("/:id/notes/:noteId", protect, courses.deleteNote);
router.get("/:id/reviews", courses.listReviews);
router.post("/:id/reviews", protect, courses.upsertReview);
router.post("/:id/announcements", protect, authorize("admin"), courses.addAnnouncement);

module.exports = router;
