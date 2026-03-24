import express from 'express';
import { isAuthenticated } from '../middleware/isAuthenticated.js';
import Item from '../models/Item.js';

const router = express.Router();

// ── READ: GET /data ──────────────────────────────────────────────────────────
// Fetch all items with optional field projection via query params
// Example: /data?fields=title,category  → returns only those fields
// Example: /data?category=Backend       → filter by category
router.get('/data', isAuthenticated, async (req, res, next) => {
  try {
    // Build projection object from comma-separated ?fields= query param
    let projection = {};
    if (req.query.fields) {
      req.query.fields.split(',').forEach((f) => {
        projection[f.trim()] = 1;
      });
    }

    // Build filter from optional ?category= query param
    const filter = {};
    if (req.query.category) filter.category = req.query.category;

    const items = await Item.find(filter, projection).sort({ createdAt: -1 });
    res.render('data', { items, query: req.query });
  } catch (error) {
    next(error);
  }
});

// ── READ: GET /data/:id ──────────────────────────────────────────────────────
// Fetch a single item by MongoDB _id
router.get('/data/:id', isAuthenticated, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).render('error', { message: 'Item not found', status: 404 });
    }
    res.render('item', { item });
  } catch (error) {
    next(error);
  }
});

// ── CREATE: GET /items/new ───────────────────────────────────────────────────
// Render form for creating a single new item (insertOne)
router.get('/items/new', isAuthenticated, (req, res) => {
  res.render('items/new', { error: null });
});

// ── CREATE: POST /items ──────────────────────────────────────────────────────
// insertOne — save one new document to the collection
router.post('/items', isAuthenticated, async (req, res, next) => {
  try {
    const { title, description, category, author } = req.body;
    await Item.create({ title, description, category, author });
    res.redirect('/data');
  } catch (error) {
    if (error.name === 'ValidationError') {
      return res.render('items/new', { error: error.message });
    }
    next(error);
  }
});

// ── CREATE: GET /items/bulk ──────────────────────────────────────────────────
// Render form for inserting many items at once (insertMany)
router.get('/items/bulk', isAuthenticated, (req, res) => {
  res.render('items/bulk', { error: null, result: null });
});

// ── CREATE: POST /items/bulk ─────────────────────────────────────────────────
// insertMany — accepts JSON array in textarea and bulk-inserts documents
router.post('/items/bulk', isAuthenticated, async (req, res, next) => {
  try {
    const docs = JSON.parse(req.body.json);
    if (!Array.isArray(docs)) throw new Error('Input must be a JSON array.');
    const result = await Item.insertMany(docs, { ordered: false });
    res.render('items/bulk', {
      error: null,
      result: `Successfully inserted ${result.length} documents.`,
    });
  } catch (error) {
    res.render('items/bulk', { error: error.message, result: null });
  }
});

// ── UPDATE: GET /items/:id/edit ──────────────────────────────────────────────
// Render edit form for a single item (updateOne)
router.get('/items/:id/edit', isAuthenticated, async (req, res, next) => {
  try {
    const item = await Item.findById(req.params.id);
    if (!item) {
      return res.status(404).render('error', { message: 'Item not found', status: 404 });
    }
    res.render('items/edit', { item, error: null });
  } catch (error) {
    next(error);
  }
});

// ── UPDATE: POST /items/:id ──────────────────────────────────────────────────
// updateOne — update a single document matched by _id
router.post('/items/:id', isAuthenticated, async (req, res, next) => {
  try {
    const { title, description, category, author } = req.body;
    await Item.updateOne(
      { _id: req.params.id },
      { $set: { title, description, category, author } }
    );
    res.redirect('/data');
  } catch (error) {
    next(error);
  }
});

// ── UPDATE: POST /items/:id/replace ─────────────────────────────────────────
// replaceOne — fully replace a document (no $set, entire doc is swapped)
router.post('/items/:id/replace', isAuthenticated, async (req, res, next) => {
  try {
    const { title, description, category, author } = req.body;
    await Item.replaceOne({ _id: req.params.id }, { title, description, category, author });
    res.redirect('/data');
  } catch (error) {
    next(error);
  }
});

// ── UPDATE: POST /items/update-many ─────────────────────────────────────────
// updateMany — update all documents matching a category
router.post('/items/update-many', isAuthenticated, async (req, res, next) => {
  try {
    const { category, newCategory } = req.body;
    const result = await Item.updateMany(
      { category },
      { $set: { category: newCategory } }
    );
    res.redirect('/data');
  } catch (error) {
    next(error);
  }
});

// ── DELETE: POST /items/:id/delete ───────────────────────────────────────────
// deleteOne — remove a single document by _id
router.post('/items/:id/delete', isAuthenticated, async (req, res, next) => {
  try {
    await Item.deleteOne({ _id: req.params.id });
    res.redirect('/data');
  } catch (error) {
    next(error);
  }
});

// ── DELETE: POST /items/delete-many ──────────────────────────────────────────
// deleteMany — remove all documents matching a given category
router.post('/items/delete-many', isAuthenticated, async (req, res, next) => {
  try {
    const { category } = req.body;
    await Item.deleteMany({ category });
    res.redirect('/data');
  } catch (error) {
    next(error);
  }
});

export default router;
