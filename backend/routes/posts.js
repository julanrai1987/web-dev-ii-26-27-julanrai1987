const express = require('express');
const fs = require('fs/promises');
const path = require('path');
const crypto = require('crypto');

const router = express.Router();

const DATA_FILE = path.join(__dirname, '..', 'data', 'posts.json');

const VALID_CATEGORIES = [
    'Groceries',
    'Energy & Warm Spaces',
    'Transport & Fuel',
    'Free & Swaps',
];

const UK_OUTWARD_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]?$/;

let writeQueue = Promise.resolve();

async function readPosts() {
    const raw = await fs.readFile(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
        throw new Error('posts.json must contain a JSON array');
    }
    return parsed;
}


async function writePostsAtomic(posts) {
    const dir = path.dirname(DATA_FILE);
    const tmpFile = path.join(dir, `posts.${crypto.randomUUID()}.tmp`);
    const payload = JSON.stringify(posts, null, 2) + '\n';

    await fs.writeFile(tmpFile, payload, 'utf8');
    await fs.rename(tmpFile, DATA_FILE);
}

function withPostsLock(mutator) {
    const next = writeQueue.then(async () => {
        const posts = await readPosts();
        const result = await mutator(posts);
        await writePostsAtomic(posts);
        return result;
    });
    writeQueue = next.catch(() => {});
    return next;
}

function validateNewPost(body) {
    const errors = [];
    const { title, description, category, postcodeArea, estimatedSaving } = body || {};

    if (typeof title !== 'string' || title.trim().length < 3 || title.trim().length > 120) {
        errors.push('title is required and must be between 3 and 120 characters.');
    }

    if (
        typeof description !== 'string' ||
        description.trim().length < 10 ||
        description.trim().length > 1000
    ) {
        errors.push('description is required and must be between 10 and 1000 characters.');
    }

    if (typeof category !== 'string' || !VALID_CATEGORIES.includes(category.trim())) {
        errors.push(`category must be one of: ${VALID_CATEGORIES.join(', ')}.`);
    }

    if (typeof postcodeArea !== 'string' || !UK_OUTWARD_POSTCODE_RE.test(postcodeArea.trim().toUpperCase())) {
        errors.push('postcodeArea must be a valid UK outward postcode (e.g. BA1, BS2, M1, CF10).');
    }

    if (
        typeof estimatedSaving !== 'string' ||
        estimatedSaving.trim().length === 0 ||
        estimatedSaving.trim().length > 40
    ) {
        errors.push('estimatedSaving is required and must be 1 to 40 characters (e.g. "£5–£10" or "Free").');
    }

    return errors;
}

router.get('/', async (req, res, next) => {
    try {
        const { category = '', area = '', sort = 'recent' } = req.query;
        let posts = await readPosts();

        const trimmedCategory = String(category).trim();
        if (trimmedCategory && trimmedCategory.toLowerCase() !== 'all') {
            if (!VALID_CATEGORIES.includes(trimmedCategory)) {
                return res.status(400).json({
                    error: `Invalid category filter. Expected one of: ${VALID_CATEGORIES.join(', ')}.`,
                });
            }
            posts = posts.filter((post) => post.category === trimmedCategory);
        }

        const trimmedArea = String(area).trim().toUpperCase();
        if (trimmedArea) {
            posts = posts.filter((post) =>
                String(post.postcodeArea || '').toUpperCase().startsWith(trimmedArea)
            );
        }

        const sortMode = String(sort).trim().toLowerCase();
        if (sortMode && sortMode !== 'recent' && sortMode !== 'top') {
            return res.status(400).json({
                error: 'Invalid sort parameter. Expected "recent" or "top".',
            });
        }

        posts.sort((a, b) => {
            if (sortMode === 'top') {
                if (b.verifiedCount !== a.verifiedCount) {
                    return b.verifiedCount - a.verifiedCount;
                }
                return new Date(b.lastVerifiedAt) - new Date(a.lastVerifiedAt);
            }
            // Default: "recent" by lastVerifiedAt descending, then createdAt descending
            const verifiedDiff = new Date(b.lastVerifiedAt) - new Date(a.lastVerifiedAt);
            if (verifiedDiff !== 0) {
                return verifiedDiff;
            }
            return new Date(b.createdAt) - new Date(a.createdAt);
        });

        res.json(posts);
    } catch (err) {
        next(err);
    }
});

router.post('/', async (req, res, next) => {
    try {
        const errors = validateNewPost(req.body);
        if (errors.length > 0) {
            return res.status(400).json({
                error: 'Validation failed',
                details: errors,
            });
        }

        const now = new Date().toISOString();
        const newPost = {
            id: `post-${crypto.randomUUID().slice(0, 8)}`,
            title: req.body.title.trim(),
            description: req.body.description.trim(),
            category: req.body.category.trim(),
            postcodeArea: req.body.postcodeArea.trim().toUpperCase(),
            estimatedSaving: req.body.estimatedSaving.trim(),
            verifiedCount: 0,
            isExpired: false,
            createdAt: now,
            lastVerifiedAt: now,
            comments: [],
        };

        await withPostsLock(async (posts) => {
            posts.unshift(newPost);
            return newPost;
        });

        res.status(201).json(newPost);
    } catch (err) {
        next(err);
    }
});

router.patch('/:id/verify', async (req, res, next) => {
    try {
        const { action } = req.body || {};
        if (action !== 'verify' && action !== 'expire') {
            return res.status(400).json({
                error: 'Invalid action. Expected "verify" or "expire".',
            });
        }

        const updatedPost = await withPostsLock(async (posts) => {
            const post = posts.find((item) => item.id === req.params.id);
            if (!post) {
                return null;
            }

            if (action === 'verify') {
                post.verifiedCount += 1;
                post.lastVerifiedAt = new Date().toISOString();
            } else if (action === 'expire') {
                post.isExpired = !post.isExpired;
            }

            return post;
        });

        if (!updatedPost) {
            return res.status(404).json({ error: 'Post not found.' });
        }

        res.json(updatedPost);
    } catch (err) {
        next(err);
    }
});

router.post('/:id/comments', async (req, res, next) => {
    try {
        const { author, text } = req.body || {};
        const errors = [];

        if (typeof author !== 'string' || author.trim().length === 0 || author.trim().length > 60) {
            errors.push('author is required and must be 1 to 60 characters.');
        }

        if (typeof text !== 'string' || text.trim().length === 0 || text.trim().length > 500) {
            errors.push('text is required and must be 1 to 500 characters.');
        }

        if (errors.length > 0) {
            return res.status(400).json({
                error: 'Validation failed',
                details: errors,
            });
        }

        const newComment = {
            id: `comment-${crypto.randomUUID().slice(0, 8)}`,
            author: author.trim(),
            text: text.trim(),
            createdAt: new Date().toISOString(),
        };

        const result = await withPostsLock(async (posts) => {
            const post = posts.find((item) => item.id === req.params.id);
            if (!post) {
                return null;
            }
            if (!Array.isArray(post.comments)) {
                post.comments = [];
            }
            post.comments.push(newComment);
            return newComment;
        });

        if (!result) {
            return res.status(404).json({ error: 'Post not found.' });
        }

        res.status(201).json(result);
    } catch (err) {
        next(err);
    }
});

module.exports = router;
