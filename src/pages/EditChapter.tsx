import { useState } from 'react'
import { supabase } from '../lib/supabase'
import ChapterForm, { type ChapterFields } from './ChapterForm'

type Chapter = ChapterFields & { id: string }
type Props = {
  chapter: Chapter
  chapters: Chapter[]
  onSaved: () => Promise<void>
  onDeleted: () => Promise<void>
  onCancel: () => void
}

export default function EditChapter({ chapter, chapters, onSaved, onDeleted, onCancel }: Props) {
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  async function save(fields: ChapterFields) {
    const { error: failed } = await supabase.from('chapters').update(fields).eq('id', chapter.id)
    if (failed) return failed.message
    await onSaved()
    return ''
  }

  async function remove() {
    if (deleting) return
    setDeleting(true)
    setError('')
    const { error: failed } = await supabase.from('chapters').delete().eq('id', chapter.id)
    if (failed) {
      setDeleting(false)
      return setError(failed.message)
    }
    // Weeks are only matched to chapters when a chapter's dates are saved, so save the
    // dates of one that overlaps to let it pick up the weeks this one leaves behind
    const overlapping = chapters.find(
      (c) =>
        c.id !== chapter.id &&
        c.start_date <= chapter.end_date &&
        c.end_date >= chapter.start_date,
    )
    if (overlapping) {
      const { error: unlinked } = await supabase
        .from('chapters')
        .update({ start_date: overlapping.start_date })
        .eq('id', overlapping.id)
      if (unlinked) console.error(unlinked) // the weeks are safe, just without a chapter
    }
    await onDeleted()
  }

  return (
    <ChapterForm
      className="edit-chapter"
      initial={chapter}
      title="Edit chapter"
      saveLabel="Save"
      onSave={save}
      onCancel={onCancel}
    >
      <div className="delete-chapter">
        {confirming ? (
          <>
            <p>
              Delete {chapter.name}? Its chapter goals will be deleted too. Your weeks stay in your
              Log.
            </p>
            <button
              type="button"
              className="link-button"
              autoFocus
              disabled={deleting}
              onClick={() => setConfirming(false)}
            >
              Keep
            </button>
            <button
              type="button"
              className="link-button danger"
              disabled={deleting}
              onClick={remove}
            >
              {deleting ? 'Deleting…' : 'Delete'}
            </button>
          </>
        ) : (
          <button type="button" className="link-button danger" onClick={() => setConfirming(true)}>
            Delete chapter
          </button>
        )}
        {error && <p className="entry-error" role="alert">{error}</p>}
      </div>
    </ChapterForm>
  )
}
