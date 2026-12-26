import { NOTE_ACTION, type Note } from '@/shared/lib/note';

import { LinkButton } from './button';
import { Muted } from './text';

import s from './notes.module.css';

interface NotesProps {
  notes: Note[];
  /** Что написать, когда замечаний нет */
  okText?: string;
  onNodeClick?: (slot: string) => void;
}

/** Блок «Проверка»: сначала ошибки, потом предупреждения */
export function Notes({ notes, okText, onNodeClick }: NotesProps) {
  const sorted = [...notes].sort(
    (a, b) => Number(a.level === 'warning') - Number(b.level === 'warning')
  );
  const hasErrors = notes.some((note) => note.level === 'error');

  return (
    <div className={s.box} aria-live="polite">
      <h3>
        Проверка:{' '}
        {notes.length ? (
          <span className={hasErrors ? s.error : s.warning}>замечаний {notes.length}</span>
        ) : (
          <span className={s.ok}>всё в порядке</span>
        )}
      </h3>
      {notes.length > 0 && (
        <ul>
          {sorted.map(({ level, text, node }) => (
            <li key={`${node?.slot ?? ''}${text}`}>
              <b className={s[level]}>{NOTE_ACTION[level]}</b>
              <span>
                {text}
                {node && onNodeClick && (
                  <>
                    {' '}
                    <LinkButton onClick={() => onNodeClick(node.slot)}>
                      Узел {node.number}
                    </LinkButton>
                  </>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}
      {!notes.length && okText && (
        <Muted small className={s.hint}>
          {okText}
        </Muted>
      )}
    </div>
  );
}
