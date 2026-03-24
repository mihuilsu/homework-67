import express from 'express';
import { isAuthenticated } from '../middleware/isAuthenticated.js';
import Item from '../models/Item.js';

const router = express.Router();

// ── CURSOR: GET /cursor ──────────────────────────────────────────────────────
// Iterates over the items collection using a Mongoose cursor instead of
// loading all documents into memory at once. Useful for large datasets.
// Optional query params:
//   ?category=Backend  → filter cursor by category
//   ?limit=20          → cap the number of documents streamed (default: 50)
router.get('/cursor', isAuthenticated, async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.category) filter.category = req.query.category;

    const limit = Math.min(parseInt(req.query.limit) || 50, 200);

    // Create a Mongoose query cursor — documents are fetched one at a time
    // from MongoDB instead of buffering the entire result set in memory.
    const cursor = Item.find(filter).sort({ createdAt: -1 }).cursor();

    const items = [];
    let count = 0;

    // Manually iterate with for-await — each document arrives individually
    for await (const doc of cursor) {
      if (count >= limit) break;
      items.push({
        _id: doc._id,
        title: doc.title,
        category: doc.category,
        author: doc.author,
        createdAt: doc.createdAt,
      });
      count++;
    }

    res.render('cursor', {
      items,
      total: count,
      limit,
      filter: req.query.category || '',
    });
  } catch (error) {
    next(error);
  }
});

// ── CURSOR STREAM: GET /cursor/stream ────────────────────────────────────────
// Demonstrates cursor as a Node.js Readable stream — sends NDJSON
// (newline-delimited JSON) so the client can process each document as it
// arrives, without waiting for the full payload.
router.get('/cursor/stream', isAuthenticated, async (req, res, next) => {
  try {
    res.setHeader('Content-Type', 'application/x-ndjson');
    res.setHeader('Transfer-Encoding', 'chunked');

    const cursor = Item.find({}).sort({ createdAt: -1 }).cursor();

    for await (const doc of cursor) {
      // Write each document as a single JSON line
      res.write(
        JSON.stringify({
          _id: doc._id,
          title: doc.title,
          category: doc.category,
          author: doc.author,
        }) + '\n'
      );
    }

    res.end();
  } catch (error) {
    next(error);
  }
});

// ── AGGREGATION: GET /stats ──────────────────────────────────────────────────
// Runs multiple aggregation pipelines to collect statistics from the
// items collection: total count, per-category breakdown, top authors,
// and a timeline of documents created per day.
router.get('/stats', isAuthenticated, async (req, res, next) => {
  try {
    // ── Pipeline 1: per-category count ──────────────────────────────────────
    // Groups all documents by category, counts them, and sorts descending.
    const byCategory = await Item.aggregate([
      { $group: { _id: '$category', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $project: { _id: 0, category: '$_id', count: 1 } },
    ]);

    // ── Pipeline 2: top authors ──────────────────────────────────────────────
    // Groups by author, counts documents and lists their unique categories.
    const byAuthor = await Item.aggregate([
      {
        $group: {
          _id: '$author',
          count: { $sum: 1 },
          categories: { $addToSet: '$category' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
      {
        $project: {
          _id: 0,
          author: '$_id',
          count: 1,
          uniqueCategories: { $size: '$categories' },
        },
      },
    ]);

    // ── Pipeline 3: creation timeline (documents per day) ───────────────────
    // Truncates createdAt to the day and counts how many documents were
    // created on each day — useful for activity charts.
    const timeline = await Item.aggregate([
      {
        $group: {
          _id: {
            $dateToString: { format: '%Y-%m-%d', date: '$createdAt' },
          },
          count: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
      { $project: { _id: 0, date: '$_id', count: 1 } },
    ]);

    // ── Pipeline 4: overall summary ─────────────────────────────────────────
    // Single-document result with total count and number of unique categories.
    const [summary] = await Item.aggregate([
      {
        $group: {
          _id: null,
          totalDocuments: { $sum: 1 },
          uniqueCategories: { $addToSet: '$category' },
          uniqueAuthors: { $addToSet: '$author' },
        },
      },
      {
        $project: {
          _id: 0,
          totalDocuments: 1,
          totalCategories: { $size: '$uniqueCategories' },
          totalAuthors: { $size: '$uniqueAuthors' },
        },
      },
    ]);

    res.render('stats', {
      summary: summary || { totalDocuments: 0, totalCategories: 0, totalAuthors: 0 },
      byCategory,
      byAuthor,
      timeline,
    });
  } catch (error) {
    next(error);
  }
});

export default router;
