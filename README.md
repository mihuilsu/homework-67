# homework-67

<div align="center">

<img src="https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=nodedotjs&logoColor=white" />
<img src="https://img.shields.io/badge/Express.js-000000?style=for-the-badge&logo=express&logoColor=white" />
<img src="https://img.shields.io/badge/MongoDB-47A248?style=for-the-badge&logo=mongodb&logoColor=white" />
<img src="https://img.shields.io/badge/Mongoose-880000?style=for-the-badge&logo=mongoose&logoColor=white" />
<img src="https://img.shields.io/badge/Passport.js-34E27A?style=for-the-badge&logo=passport&logoColor=white" />

<br /><br />

<img src="https://img.shields.io/badge/version-3.0.0-blue?style=flat-square" />
<img src="https://img.shields.io/badge/license-MIT-green?style=flat-square" />
<img src="https://img.shields.io/badge/author-mihuilsu-orange?style=flat-square" />
<img src="https://img.shields.io/badge/cursors-✓-brightgreen?style=flat-square" />
<img src="https://img.shields.io/badge/aggregation-✓-brightgreen?style=flat-square" />

<br /><br />

> **Express + MongoDB Atlas with cursor-based document iteration and aggregation pipelines for statistical analysis.**

</div>

---

## 📋 Table of Contents

- [Overview](#-overview)
- [What's New in homework-67](#-whats-new-in-homework-67)
- [Tech Stack](#-tech-stack)
- [Getting Started](#-getting-started)
- [Project Structure](#-project-structure)
- [New Routes](#-new-routes)
  - [Cursor Routes](#cursor-routes)
  - [Aggregation Route](#aggregation-route)
- [Route Examples & Expected Responses](#-route-examples--expected-responses)
- [Testing Guide](#-testing-guide)
- [Author](#-author)

---

## 🌐 Overview

**homework-67** extends the full CRUD project (homework-66) by introducing two important MongoDB performance and analytics techniques:

- **Cursors** — iterate over documents one at a time instead of loading everything into memory, demonstrated both via `for await…of` and as an NDJSON stream.
- **Aggregation Pipelines** — collect complex statistics (`$group`, `$sum`, `$addToSet`, `$sort`, `$dateToString`) across the `items` collection and display them as a visual dashboard.

---

## 🆕 What's New in homework-67

| Feature | Technique | Route |
|---|---|---|
| Cursor iteration (page) | `cursor()` + `for await…of` | `GET /cursor` |
| Cursor as NDJSON stream | `cursor()` + `res.write()` | `GET /cursor/stream` |
| Stats dashboard | Aggregation pipeline ×4 | `GET /stats` |

---

## 🛠 Tech Stack

| Technology | Purpose |
|---|---|
| ![Node.js](https://img.shields.io/badge/Node.js-339933?style=flat-square&logo=nodedotjs&logoColor=white) | Runtime environment |
| ![Express.js](https://img.shields.io/badge/Express.js-000000?style=flat-square&logo=express&logoColor=white) | Web framework |
| ![MongoDB Atlas](https://img.shields.io/badge/MongoDB_Atlas-47A248?style=flat-square&logo=mongodb&logoColor=white) | Cloud database |
| ![Mongoose](https://img.shields.io/badge/Mongoose-880000?style=flat-square&logo=mongoose&logoColor=white) | ODM — cursor API, aggregation |
| ![Passport](https://img.shields.io/badge/Passport.js-34E27A?style=flat-square&logo=passport&logoColor=white) | Session authentication |
| ![EJS](https://img.shields.io/badge/EJS-B4CA65?style=flat-square&logo=ejs&logoColor=black) | Server-side templating |

---

## 🚀 Getting Started

```bash
git clone https://github.com/mihuilsu/homework-67.git
cd homework-67
npm install
cp .env.example .env   # fill in MONGODB_URI and SESSION_SECRET
node seed.js           # populate the collection
npm run dev
```

### Environment Variables

```env
PORT=3000
MONGODB_URI=mongodb+srv://<username>:<password>@cluster0.xxxxx.mongodb.net/homework67?retryWrites=true&w=majority&appName=Cluster0
SESSION_SECRET=your_long_random_secret
```

---

## 📁 Project Structure

```
homework-67/
├── config/
│   ├── db.js
│   └── passport.js
├── middleware/
│   └── isAuthenticated.js
├── models/
│   ├── User.js
│   └── Item.js
├── routes/
│   ├── auth.js            # Login / register / logout
│   ├── data.js            # Full CRUD (from homework-66)
│   └── advanced.js        # ★ NEW — cursor + aggregation routes
├── views/
│   ├── partials/
│   ├── items/
│   ├── cursor.ejs         # ★ NEW — cursor iteration page
│   ├── stats.ejs          # ★ NEW — aggregation dashboard
│   ├── data.ejs
│   ├── item.ejs
│   └── ...
├── public/css/style.css
├── app.js
├── seed.js
└── package.json
```

---

## 🔌 New Routes

### Cursor Routes

#### `GET /cursor`

Iterates over the `items` collection using a **Mongoose cursor** with `for await…of`. Documents are processed one at a time — no full array is ever held in memory.

**Query parameters:**

| Param | Description | Default |
|---|---|---|
| `category` | Filter documents by category | *(all)* |
| `limit` | Max documents to iterate | `50` |

**Core logic:**

```js
// Open a cursor — no data fetched yet
const cursor = Item.find(filter).sort({ createdAt: -1 }).cursor();

const items = [];
let count = 0;

// Each iteration fetches ONE document from MongoDB
for await (const doc of cursor) {
  if (count >= limit) break;
  items.push({ _id: doc._id, title: doc.title, category: doc.category });
  count++;
}
```

**Why cursors?** With `Item.find({})` the entire result set is loaded into a JavaScript array before the first document can be used. A cursor lets you process millions of documents with constant memory usage — only one document lives in memory at a time.

---

#### `GET /cursor/stream`

Demonstrates the cursor as a **Node.js Readable stream**. Each document is serialised as a JSON line and written to the HTTP response immediately — the client can parse results before the query finishes.

**Response type:** `application/x-ndjson` (newline-delimited JSON)

**Core logic:**

```js
res.setHeader('Content-Type', 'application/x-ndjson');
const cursor = Item.find({}).cursor();

for await (const doc of cursor) {
  res.write(JSON.stringify({ _id: doc._id, title: doc.title }) + '\n');
}
res.end();
```

**Example output** (each line is a complete JSON object):
```
{"_id":"665f...","title":"Node.js Intro","category":"Backend"}
{"_id":"665f...","title":"MongoDB Atlas","category":"Database"}
```

---

### Aggregation Route

#### `GET /stats`

Runs **four aggregation pipelines** in parallel and renders the results as a stats dashboard.

---

**Pipeline 1 — Documents per category**

```js
Item.aggregate([
  { $group: { _id: '$category', count: { $sum: 1 } } },
  { $sort: { count: -1 } },
  { $project: { _id: 0, category: '$_id', count: 1 } },
])
```

Groups every document by its `category` field, counts them with `$sum: 1`, and sorts the result from most to least. The `$project` stage renames `_id` to `category` for readability.

---

**Pipeline 2 — Top authors**

```js
Item.aggregate([
  {
    $group: {
      _id: '$author',
      count: { $sum: 1 },
      categories: { $addToSet: '$category' },  // unique set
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
])
```

Groups by author, counts their documents, collects their **unique categories** using `$addToSet`, then computes the size of that set with `$size`.

---

**Pipeline 3 — Creation timeline**

```js
Item.aggregate([
  {
    $group: {
      _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
      count: { $sum: 1 },
    },
  },
  { $sort: { _id: 1 } },
  { $project: { _id: 0, date: '$_id', count: 1 } },
])
```

Truncates each document's `createdAt` timestamp to the day (`YYYY-MM-DD`) using `$dateToString`, then groups and counts — producing a per-day activity timeline.

---

**Pipeline 4 — Overall summary**

```js
Item.aggregate([
  {
    $group: {
      _id: null,
      totalDocuments:   { $sum: 1 },
      uniqueCategories: { $addToSet: '$category' },
      uniqueAuthors:    { $addToSet: '$author' },
    },
  },
  {
    $project: {
      _id: 0,
      totalDocuments:   1,
      totalCategories:  { $size: '$uniqueCategories' },
      totalAuthors:     { $size: '$uniqueAuthors' },
    },
  },
])
```

A single-pass scan that produces three summary numbers: total documents, distinct category count, distinct author count.

---

## 🧪 Route Examples & Expected Responses

### `GET /cursor`

```
GET http://localhost:3000/cursor
→ Renders cursor.ejs — table of up to 50 documents
```

```
GET http://localhost:3000/cursor?category=Backend&limit=10
→ Table showing max 10 Backend documents
```

### `GET /cursor/stream`

Open in browser or test with curl:

```bash
curl http://localhost:3000/cursor/stream
```

Expected output (one JSON object per line):
```
{"_id":"665f1a2b...","title":"Node.js Intro","category":"Backend","author":"mihuilsu"}
{"_id":"665f1a3c...","title":"MongoDB Atlas","category":"Database","author":"mihuilsu"}
...
```

### `GET /stats`

```
GET http://localhost:3000/stats
→ Renders stats.ejs dashboard with 4 aggregation results
```

Expected data shapes:

```json
// byCategory
[{ "category": "Backend", "count": 3 }, { "category": "Database", "count": 2 }]

// byAuthor
[{ "author": "mihuilsu", "count": 6, "uniqueCategories": 4 }]

// timeline
[{ "date": "2024-06-01", "count": 6 }]

// summary
{ "totalDocuments": 6, "totalCategories": 4, "totalAuthors": 1 }
```

---

## 🧪 Testing Guide

1. Start the server: `npm run dev`
2. Register at `http://localhost:3000/register`
3. Open `http://localhost:3000/cursor` — see cursor iteration table
4. Open `http://localhost:3000/cursor?category=Backend&limit=3` — filtered cursor
5. Open `http://localhost:3000/cursor/stream` — raw NDJSON in the browser
6. Open `http://localhost:3000/stats` — aggregation dashboard
7. Add more items via `/items/new` or `/items/bulk`, then refresh `/stats` to see updated counts

---

## 👤 Author

<div align="center">

<img src="https://img.shields.io/badge/GitHub-mihuilsu-181717?style=for-the-badge&logo=github&logoColor=white" />

**mihuilsu** — Hillel IT Fullstack Course

</div>

---

<div align="center">
<img src="https://img.shields.io/badge/Made%20with-❤️-red?style=flat-square" />
<img src="https://img.shields.io/badge/MongoDB-Aggregation_Pipelines-47A248?style=flat-square&logo=mongodb&logoColor=white" />
</div>
