import { useEffect, useState, type FormEvent } from 'react'
import { spriteUrl } from '../../components/CatAvatar'
import { api, type Todo } from '../../lib/api'

const MAX_LENGTH = 120
const icon = (name: string) => spriteUrl(`todo/${name}.png`)

/**
 * To-do list under the focus timer. Saved to the player's account; ticked
 * tasks stay (crossed out) until deleted or cleared. Changes show at once
 * and are undone if the server says no.
 */
export function TodoCard() {
  const [todos, setTodos] = useState<Todo[] | null>(null)
  const [text, setText] = useState('')
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    api
      .getTodos()
      .then((t) => !cancelled && setTodos(t))
      .catch((e) => !cancelled && setError(e instanceof Error ? e.message : 'Could not load your list.'))
    return () => {
      cancelled = true
    }
  }, [])

  const list = todos ?? []
  const doneCount = list.filter((t) => t.done).length

  /** Apply a change now, put the old list back if saving fails. */
  async function optimistic(next: Todo[], save: () => Promise<void>) {
    const before = todos
    setTodos(next)
    setError(null)
    try {
      await save()
    } catch (e) {
      setTodos(before)
      setError(e instanceof Error ? e.message : 'Could not save.')
    }
  }

  async function add(e: FormEvent) {
    e.preventDefault()
    const value = text.trim()
    if (!value || adding) return
    setAdding(true)
    setError(null)
    try {
      const todo = await api.addTodo(value)
      setTodos((t) => [...(t ?? []), todo])
      setText('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add that.')
    } finally {
      setAdding(false)
    }
  }

  const toggle = (todo: Todo) =>
    optimistic(
      list.map((t) => (t.id === todo.id ? { ...t, done: !t.done } : t)),
      () => api.setTodoDone(todo.id, !todo.done),
    )
  const remove = (ids: number[]) =>
    optimistic(
      list.filter((t) => !ids.includes(t.id)),
      () => api.deleteTodos(ids),
    )

  return (
    <section className="pixel-box flex flex-col gap-3 p-4" aria-labelledby="todo-title">
      <div className="border-line flex items-center justify-between gap-2 border-b-3 pb-3">
        <h2 id="todo-title" className="font-pixel text-sm">
          TO-DO
        </h2>
        {list.length > 0 && (
          <span className="pixel-inset px-2 py-1 text-[11px] font-bold">
            {doneCount}/{list.length} DONE
          </span>
        )}
      </div>

      <form onSubmit={add} className="flex items-stretch gap-2">
        <input
          className="pixel-input py-1.5 text-xs"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_LENGTH}
          placeholder="ADD A TASK..."
          aria-label="New task"
        />
        <button
          type="submit"
          disabled={!text.trim() || adding}
          className="pixel-btn flex shrink-0 items-center justify-center px-2"
          aria-label="Add task"
        >
          <img src={icon('Add')} alt="" className="pixelated size-6" draggable={false} />
        </button>
      </form>

      {error && (
        <p className="text-danger text-center text-[10px]" role="alert">
          {error}
        </p>
      )}

      {todos === null ? (
        !error && <p className="text-muted text-center text-[10px]">LOADING...</p>
      ) : list.length === 0 ? (
        <p className="text-muted py-2 text-center text-[10px]">NOTHING HERE YET. WHAT ARE YOU STUDYING TODAY?</p>
      ) : (
        <ul className="-mr-1 flex max-h-80 flex-col gap-1.5 overflow-y-auto pr-1">
          {list.map((t) => (
            <li key={t.id} className="bg-panel-alt border-line flex items-center gap-2 rounded-[3px] border-3 px-1.5 py-1">
              <button
                onClick={() => void toggle(t)}
                className="shrink-0 cursor-pointer"
                role="checkbox"
                aria-checked={t.done}
                aria-label={t.text}
              >
                <img
                  src={icon(t.done ? 'Checkbox_ticked' : 'Checkbox_Empty')}
                  alt=""
                  className="pixelated size-6"
                  draggable={false}
                />
              </button>
              <span className={`min-w-0 flex-1 text-xs break-words ${t.done ? 'text-muted line-through' : ''}`}>{t.text}</span>
              <button
                onClick={() => void remove([t.id])}
                className="shrink-0 cursor-pointer opacity-80 hover:opacity-100"
                aria-label={`Delete "${t.text}"`}
              >
                <img src={icon('Trash_Can')} alt="" className="pixelated size-6" draggable={false} />
              </button>
            </li>
          ))}
        </ul>
      )}

      {doneCount > 0 && (
        <button
          onClick={() => void remove(list.filter((t) => t.done).map((t) => t.id))}
          className="pixel-btn self-end px-3 py-1 text-[10px]"
        >
          CLEAR DONE ({doneCount})
        </button>
      )}
    </section>
  )
}
