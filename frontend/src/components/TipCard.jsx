import {CATEGORY_META} from "../contants.js";
import {formatRelativeTime} from "../utils/date.js";

export default function TipCard({
                                    post,
                                    isSelected,
                                    onSelect,
                                    onVerify,
                                    onToggleExpire,
                                }) {
    const meta = CATEGORY_META[post.category] || {
        color: '#334155',
        bg: '#e2e8f0',
        label: post.category,
    };

    const commentCount = Array.isArray(post.comments) ? post.comments.length : 0;

    return (
        <article
            className={`tip-card ${post.isExpired ? 'tip-card--expired' : ''} ${
                isSelected ? 'tip-card--selected' : ''
            }`}
            onClick={() => onSelect(post)}
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onSelect(post);
                }
            }}
        >
            <div className="tip-card__top">
        <span
            className="category-badge"
            style={{ color: meta.color, backgroundColor: meta.bg }}
        >
          {meta.label}
        </span>
                <div className="tip-card__badges">
                    <span className="postcode-badge">{post.postcodeArea}</span>
                    <span className="saving-badge">{post.estimatedSaving}</span>
                </div>
            </div>

            <h3 className="tip-card__title">{post.title}</h3>
            <p className="tip-card__desc">{post.description}</p>

            {post.isExpired && (
                <div className="expired-banner">Marked expired / paused</div>
            )}

            <div className="tip-card__footer" onClick={(e) => e.stopPropagation()}>
                <div className="tip-card__actions">
                    <button
                        type="button"
                        className="btn-verify"
                        onClick={() => onVerify(post)}
                        disabled={post.isExpired}
                        title={post.isExpired ? 'Reactivate post to verify' : 'Confirm this tip still works'}
                    >
                        Still Active ({post.verifiedCount})
                    </button>
                    <button
                        type="button"
                        className="btn-expire"
                        onClick={() => onToggleExpire(post)}
                    >
                        {post.isExpired ? 'Reactivate' : 'Mark Expired'}
                    </button>
                </div>

                <div className="tip-card__meta">
          <span title={`Last verified ${post.lastVerifiedAt}`}>
            {formatRelativeTime(post.lastVerifiedAt)}
          </span>
                    <button
                        type="button"
                        className="btn-comments-link"
                        onClick={() => onSelect(post)}
                    >
                        {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
                    </button>
                </div>
            </div>
        </article>
    );
}
