import { useState } from 'react';
import {CATEGORIES} from "../contants.js";

export default function NewTipForm({ defaultArea = '', onSubmit, onCancel }) {
    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [category, setCategory] = useState(CATEGORIES[0]);
    const [postcodeArea, setPostcodeArea] = useState(defaultArea);
    const [estimatedSaving, setEstimatedSaving] = useState('');
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(e) {
        e.preventDefault();
        setError('');
        setSubmitting(true);

        try {
            await onSubmit({
                title: title.trim(),
                description: description.trim(),
                category,
                postcodeArea: postcodeArea.trim().toUpperCase(),
                estimatedSaving: estimatedSaving.trim(),
            });
        } catch (err) {
            setError(err.message || 'Please check your input and try again.');
            setSubmitting(false);
        }
    }

    return (
        <form className="new-tip-form" onSubmit={handleSubmit}>
            <div className="new-tip-form__header">
                <h2>Share a Local Tip</h2>
                <button
                    type="button"
                    className="btn-close"
                    onClick={onCancel}
                    aria-label="Close form"
                >
                    ✕
                </button>
            </div>

            {error && <div className="form-error">{error}</div>}

            <label>
                <span>Tip Title *</span>
                <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={120}
                    placeholder="e.g. Tesco Express 75% yellow stickers after 8pm"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                />
            </label>

            <div className="form-row">
                <label>
                    <span>Category *</span>
                    <select value={category} onChange={(e) => setCategory(e.target.value)}>
                        {CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>
                </label>

                <label>
                    <span>Postcode Area *</span>
                    <input
                        type="text"
                        required
                        maxLength={6}
                        placeholder="e.g. BA1, M1, E8"
                        value={postcodeArea}
                        onChange={(e) => setPostcodeArea(e.target.value.toUpperCase())}
                    />
                </label>
            </div>

            <label>
                <span>Estimated Saving *</span>
                <input
                    type="text"
                    required
                    maxLength={40}
                    placeholder='e.g. "£5–£10" or "Free"'
                    value={estimatedSaving}
                    onChange={(e) => setEstimatedSaving(e.target.value)}
                />
            </label>

            <label>
                <span>Details *</span>
                <textarea
                    required
                    rows={4}
                    minLength={10}
                    maxLength={1000}
                    placeholder="Include exact location, times, or what to bring..."
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                />
            </label>

            <div className="new-tip-form__actions">
                <button type="button" className="btn-secondary" onClick={onCancel}>
                    Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={submitting}>
                    {submitting ? 'Publishing...' : 'Publish Tip'}
                </button>
            </div>
        </form>
    );
}
