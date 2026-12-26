import { useState } from 'react';
import { formatRelativeTime } from '../utils/date';
import {CATEGORY_META} from "../contants.js";

export default function PostDetails({
                                       post,
                                       onClose,
                                       onVerify,
                                       onToggleExpire,
                                       onAddComment,
                                   }) {
    const [author, setAuthor] = useState('');
    const [text, setText] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    if (!post) return null;

    const meta = CATEGORY_META[post.category] || {
        color: '#334155',
        bg: '#e2e8f0',
        label: post.category,
    };
    const comments = Array.isArray(post.comments) ? post.comments : [];

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');

        if (!author.trim() || !text.trim()) {
            setError('Please enter both your name and a comment.');
            return;
        }

        setSubmitting(true);
        try {
            await onAddComment(post.id, { author: author.trim(), text: text.trim() });
            setText('');
        } catch (err) {
            setError(err.message || 'Could not post comment.');
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="post-detail">
            <div className="post-detail__header">
        <span
            className="category-badge"
            style={{ color: meta.color, backgroundColor: meta.bg }}
        >
          {meta.label}
        </span>
                <button
                    type="button"
                    className="btn-close"
                    onClick={onClose}
                    aria-label="Close detail panel"
                >
                    ✕
                </button>
            </div>

            <div className="post-detail__badges">
                <span className="postcode-badge">{post.postcodeArea}</span>
                <span className="saving-badge">Saves {post.estimatedSaving}</span>
                {post.isExpired && <span className="expired-pill">Expired</span>}
            </div>

            <h2 className="post-detail__title">{post.title}</h2>
            <p className="post-detail__desc">{post.description}</p>

            <div className="post-detail__timestamps">
                <span>Posted {formatRelativeTime(post.createdAt)}</span>
                <span>•</span>
                <span>Last verified {formatRelativeTime(post.lastVerifiedAt)}</span>
            </div>

            <div className="post-detail__actions">
                <button
                    type="button"
                    className="btn-verify"
                    onClick={() => onVerify(post)}
                    disabled={post.isExpired}
                >
                    Still Active ({post.verifiedCount})
                </button>
                <button
                    type="button"
                    className="btn-expire"
                    onClick={() => onToggleExpire(post)}
                >
                    {post.isExpired ? 'Reactivate Tip' : 'Mark Expired'}
                </button>
            </div>

            <hr className="divider" />

            <section className="comments-section">
                <h3>Community Notes ({comments.length})</h3>

                {comments.length === 0 ? (
                    <p className="empty-comments">No comments yet. Share an update if you visited recently!</p>
                ) : (
                    <ul className="comments-list">
                        {comments.map((comment) => (
                            <li key={comment.id} className="comment-item">
                                <div className="comment-item__head">
                                    <strong>{comment.author}</strong>
                                    <span>{formatRelativeTime(comment.createdAt)}</span>
                                </div>
                                <p>{comment.text}</p>
                            </li>
                        ))}
                    </ul>
                )}

                <form className="comment-form" onSubmit={handleSubmit}>
                    <h4>Add an update</h4>
                    {error && <div className="form-error">{error}</div>}
                    <input
                        type="text"
                        placeholder="Your name (e.g. Samira K.)"
                        value={author}
                        maxLength={60}
                        onChange={(e) => setAuthor(e.target.value)}
                    />
                    <textarea
                        rows={3}
                        placeholder="Still stocked? Price changed? Let neighbours know..."
                        value={text}
                        maxLength={500}
                        onChange={(e) => setText(e.target.value)}
                    />
                    <button type="submit" className="btn-primary" disabled={submitting}>
                        {submitting ? 'Posting...' : 'Post Comment'}
                    </button>
                </form>
            </section>
        </div>
    );
}
